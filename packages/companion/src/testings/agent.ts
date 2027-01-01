import { readFileSync } from "node:fs";
import process from "node:process";
import { Writable } from "node:stream";
import {
  agent,
  McpOverAcpCaller,
  methods,
  ndJsonStream,
  PROTOCOL_VERSION,
  RequestError,
} from "@agentclientprotocol/sdk/unstable";
import { Schema } from "effect";

/**
 * An assistant for tests, which speaks ACP on stdio like the real ones, and
 * asks before it uses a tool like Codex. It does what it is told word for word:
 * `use adjust_light {"exposure": 10}` uses that tool, and after `say` it
 * repeats what follows. A file named in its first argument can hold that instead,
 * for a chat that reads like one. Node runs this file as it is.
 */

const Said = Schema.Struct({
  type: Schema.Literal("text"),
  text: Schema.String,
});
const isSaid = Schema.is(Said);
const readInput = Schema.decodeUnknownSync(
  Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown)),
);
const readDecision = Schema.decodeUnknownSync(
  Schema.Struct({ outcome: Schema.Struct({ outcome: Schema.String }) }),
);
const readAnswer = Schema.decodeUnknownSync(
  Schema.Struct({
    content: Schema.Array(Schema.Struct({ type: Schema.String })),
    isError: Schema.optionalKey(Schema.Boolean),
  }),
);

const Use = /^use (\w+) (\{.*\})$/;
const Ends = /\n|; /;
const Say = /^say (.+)$/;
/** Where a test says that nobody signed in yet. */
const needsSignIn = process.argv.includes("signed-out");

const input = new ReadableStream<Uint8Array>({
  start: (controller) => {
    process.stdin.on("data", (bytes: Uint8Array) => controller.enqueue(bytes));
    process.stdin.on("end", () => controller.close());
  },
});
const [, , script = ""] = process.argv;
const does = script === "" ? "" : readFileSync(script, "utf8");
const mcp = new McpOverAcpCaller();
const allow = { optionId: "once", name: "Allow", kind: "allow_once" } as const;
const sessionId = "session";
let signedIn = !needsSignIn;
let serverId = "";
let uses = 0;

agent({ name: "stand-in" })
  .onRequest(methods.agent.initialize, () => ({
    protocolVersion: PROTOCOL_VERSION,
    agentCapabilities: { mcpCapabilities: { acp: true } },
    authMethods: [{ id: "chat-gpt", name: "ChatGPT" }],
  }))
  .onRequest(methods.agent.authenticate, () => {
    signedIn = true;
    return {};
  })
  .onRequest(methods.agent.session.new, ({ params }) => {
    if (!signedIn) throw RequestError.authRequired();
    const [server] = params.mcpServers;
    if (server && "serverId" in server) serverId = server.serverId;
    return { sessionId };
  })
  .onRequest(methods.agent.session.prompt, async ({ params, client: app }) => {
    const asked = params.prompt.filter(isSaid).map(({ text }) => text);
    const lines = (does || asked.join("\n")).split(Ends);
    const tell = (text: string) =>
      app.notify(methods.client.session.update, {
        sessionId,
        update: {
          ...{ sessionUpdate: "agent_message_chunk", messageId: "said" },
          content: { type: "text", text },
        },
      });
    for (const line of lines) {
      const [, words] = Say.exec(line) ?? [];
      if (words !== undefined) await tell(words);
      const [, tool, given] = Use.exec(line) ?? [];
      if (tool === undefined || given === undefined) continue;
      const args = readInput(given);
      const toolCallId = `use-${++uses}`;
      await app.notify(methods.client.session.update, {
        sessionId,
        update: {
          ...{ sessionUpdate: "tool_call", toolCallId, title: tool },
          rawInput: { server: "fade", tool, arguments: args },
          _meta: { is_mcp_tool_call: true },
        },
      });
      const { outcome } = readDecision(
        await app.request(methods.client.session.requestPermission, {
          sessionId,
          toolCall: { toolCallId },
          options: [allow],
        }),
      );
      if (outcome.outcome !== "selected") continue;
      const answer = await mcp.request(app, serverId, "tools/call", {
        name: tool,
        arguments: args,
      });
      if ("result" in answer && readAnswer(answer.result).isError) {
        await tell("That was refused. ");
      }
    }
    return { stopReason: "end_turn" };
  })
  .connect(ndJsonStream(Writable.toWeb(process.stdout), input));
