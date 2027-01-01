import type {
  AgentContext,
  NewSessionRequest,
  PromptRequest,
  SessionUpdate,
  Stream,
} from "@agentclientprotocol/sdk/unstable";
import type { AgentEvent, AgentTool } from "@earendil-works/pi-agent-core";
import type { ModelFailed } from "../../model";
import type { Description } from "../../tool";
import type { Run } from "../run";
import type { Thinker } from "../thinker";
import type { Options, Session } from "./session";
import {
  agent,
  McpOverAcpCaller,
  methods,
  PROTOCOL_VERSION,
  RequestError,
} from "@agentclientprotocol/sdk/unstable";
import { Effect, Schema } from "effect";
import { Listed, PicturePart, TextPart, ToolAnswer } from "./messages";
import { makeSession } from "./session";

/**
 * The side that thinks: Pi, spoken to over ACP. It reaches the tools of the app
 * through the same connection, as an MCP server there.
 */

const isSaid = Schema.is(TextPart);
const isShown = Schema.is(PicturePart);
const readEnd = Schema.decodeUnknownSync(
  Schema.Struct({
    ...ToolAnswer.fields,
    details: Schema.optionalKey(Schema.Unknown),
  }),
);

/** What the app is told of what Pi does, with the message that it is part of. */
function updatesOf(
  event: AgentEvent,
  messageId: string,
): ReadonlyArray<SessionUpdate> {
  switch (event.type) {
    case "message_update":
      return event.assistantMessageEvent.type === "text_delta"
        ? [
            {
              ...{ sessionUpdate: "agent_message_chunk", messageId },
              content: {
                type: "text",
                text: event.assistantMessageEvent.delta,
              },
            },
          ]
        : [];
    case "tool_execution_start":
      return [
        {
          ...{ sessionUpdate: "tool_call", status: "in_progress" },
          ...{ toolCallId: event.toolCallId, title: event.toolName },
          rawInput: event.args,
        },
      ];
    case "tool_execution_end": {
      const { content, details } = readEnd(event.result);
      return [
        {
          sessionUpdate: "tool_call_update",
          toolCallId: event.toolCallId,
          status: event.isError ? "failed" : "completed",
          // Pi may have rounded what the model wrote, to fit the schema.
          ...(!event.isError && { rawInput: details }),
          // The app has its own pictures: only what was said comes back to it.
          content: content
            .filter(isSaid)
            .map((part) => ({ type: "content", content: part })),
        },
      ];
    }
    default:
      return [];
  }
}

/** What a server of MCP answers, or its error as one of ours. */
const ask = <A>(
  answers: Schema.Decoder<A>,
  request: () => ReturnType<McpOverAcpCaller["request"]>,
) =>
  Effect.gen(function* () {
    const outcome = yield* Effect.tryPromise(request);
    if ("error" in outcome) {
      return yield* Effect.fail(RequestError.internalError(outcome.error));
    }
    return yield* Schema.decodeUnknownEffect(answers)(outcome.result);
  });

/** The app at the other end, and one of the servers it told us of. */
interface Server {
  readonly mcp: McpOverAcpCaller;
  readonly app: AgentContext;
  readonly serverId: string;
}

const piTool = (
  { mcp, app, serverId }: Server,
  { name, description, inputSchema }: Description,
  run: Run,
): AgentTool<object, unknown> => ({
  ...{ name, label: name, description, parameters: inputSchema },
  // One by one: each may build on what the one before it did.
  executionMode: "sequential",
  execute: (_id, input, signal) =>
    run(
      ask(ToolAnswer, () =>
        mcp.request(
          ...([app, serverId, "tools/call"] as const),
          { name, arguments: input },
          signal ? { signal } : {},
        ),
      ).pipe(
        Effect.map(({ content, isError = false }) => ({
          ...{ content: content.map((part) => ({ ...part })) },
          ...{ isError, details: input },
        })),
      ),
    ),
});

const toolsOf = (server: Server, run: Run) =>
  ask(Listed, () =>
    server.mcp.request(server.app, server.serverId, "tools/list", {}),
  ).pipe(
    Effect.map(({ tools }) => tools.map((tool) => piTool(server, tool, run))),
  );

/** A failure in the words of ACP, which the app can read again. */
const told = ({ reason, message }: ModelFailed) =>
  RequestError.internalError({ reason }, message);

/** Every tool that the app has. Nothing is asked of any other server. */
const toolsOfApp = (
  mcp: McpOverAcpCaller,
  app: AgentContext,
  { mcpServers }: NewSessionRequest,
  run: Run,
) =>
  Effect.map(
    Effect.forEach(mcpServers, (server) =>
      "serverId" in server
        ? toolsOf({ mcp, app, serverId: server.serverId }, run)
        : Effect.fail(RequestError.invalidParams()),
    ),
    (tools) => tools.flat(),
  );

/** Has the harness answer, and tells the app all that it does on the way. */
const answerPrompt = Effect.fnUntraced(function* (
  { prompt: start }: Session,
  app: AgentContext,
  { sessionId, prompt }: PromptRequest,
) {
  const asked = {
    text: prompt
      .filter(isSaid)
      .map((part) => part.text)
      .join("\n\n"),
    pictures: prompt.filter(isShown),
  };
  const sent: Array<Promise<void>> = [];
  let message = "";
  const stopReason = yield* start(asked, (event) => {
    if (event.type === "message_start") message = crypto.randomUUID();
    for (const update of updatesOf(event, message)) {
      const one = app.notify(methods.client.session.update, {
        ...{ sessionId, update },
      });
      // Nobody waits for it any more once the conversation is closed.
      one.catch(() => undefined);
      sent.push(one);
    }
  }).pipe(Effect.mapError(told));
  yield* Effect.tryPromise(() => Promise.all(sent));
  return { stopReason };
});

/** The conversations that go on, by their ids. */
function sessionsWith(
  options: Options,
  think: Effect.Effect<Thinker, ModelFailed>,
) {
  const sessions = new Map<string, Session>();
  return {
    begin: Effect.fnUntraced(function* (
      tools: ReadonlyArray<AgentTool<object, unknown>>,
    ) {
      const thinker = yield* Effect.mapError(think, told);
      const sessionId = crypto.randomUUID();
      sessions.set(sessionId, makeSession(options, thinker, [...tools]));
      return { sessionId };
    }),
    of: (id: string) =>
      Effect.fromNullishOr(sessions.get(id)).pipe(
        Effect.mapError(() => RequestError.resourceNotFound(id)),
      ),
  };
}

/** Answers whoever is at the other end of `stream`, until that is closed. */
export function serve(
  options: Options,
  think: Effect.Effect<Thinker, ModelFailed>,
  stream: Stream,
  run: Run,
): void {
  const mcp = new McpOverAcpCaller({
    clientInfo: { name: "harness", version: "1" },
  });
  const sessions = sessionsWith(options, think);
  agent({ name: "harness" })
    .onNotification(methods.agent.mcp.message, mcp.handleNotification)
    .onRequest(methods.agent.initialize, () => ({
      protocolVersion: PROTOCOL_VERSION,
      agentCapabilities: { mcpCapabilities: { acp: true } },
    }))
    .onRequest(methods.agent.session.new, ({ client: app, params }) =>
      run(Effect.flatMap(toolsOfApp(mcp, app, params, run), sessions.begin)),
    )
    .onNotification(methods.agent.session.cancel, ({ params }) =>
      run(
        Effect.flatMap(sessions.of(params.sessionId), ({ cancel }) => cancel),
      ),
    )
    .onRequest(methods.agent.session.prompt, ({ client: app, params }) =>
      run(
        Effect.flatMap(sessions.of(params.sessionId), (session) =>
          answerPrompt(session, app, params),
        ),
      ),
    )
    .connect(stream);
}
