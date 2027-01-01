import type {
  Stream as AcpStream,
  ClientContext,
  McpRequestHandler,
  NewSessionRequest,
  PromptRequest,
  SessionUpdate,
} from "@agentclientprotocol/sdk/unstable";
import type { Picture, Shown, Tool } from "../../tool";
import type { Run } from "../run";
import type { Listed, ToolAnswer } from "./messages";
import {
  client,
  McpOverAcpProvider,
  methods,
  PROTOCOL_VERSION,
} from "@agentclientprotocol/sdk/unstable";
import { Cause, Effect, Exit, Option, Schema } from "effect";
import { ToolCall } from "./messages";

/** The side of the app: it asks, and has the tools. */

const picturePart = ({ data, mimeType }: Picture) => ({
  ...{ type: "image" as const, data, mimeType },
});

const contentOf = (answer: string | Shown): ToolAnswer["content"] =>
  typeof answer === "string"
    ? [{ type: "text", text: answer }]
    : [
        { type: "text", text: answer.text },
        ...answer.pictures.map(picturePart),
      ];

const answerOf = (
  exit: Exit.Exit<string | Shown, { readonly message: string }>,
) =>
  Exit.match(exit, {
    onSuccess: (answer): ToolAnswer => ({ content: contentOf(answer) }),
    onFailure: (cause): ToolAnswer => ({
      content: [
        {
          type: "text",
          text: Option.match(Cause.findErrorOption(cause), {
            onNone: () => "This tool broke.",
            onSome: ({ message }) => message,
          }),
        },
      ],
      isError: true,
    }),
  });

const readCall = Schema.decodeUnknownOption(ToolCall);
const NoCall: typeof ToolCall.Type = { name: "" };

/** What MCP of 2026-07-28 wants with every answer, older ones ignore it. */
const complete = { resultType: "complete" };
/** Nothing of an app is to be kept: its tools change while it is used. */
const fresh = { ...complete, ttlMs: 0, cacheScope: "private" };

/** How an assistant that speaks MCP itself gets to know the server. */
const discovered = {
  ...fresh,
  supportedVersions: ["2026-07-28"],
  capabilities: { tools: {} },
  serverInfo: { name: "app", version: "1" },
};

/** The tools of an app, as an MCP server that never leaves the page. */
export const serverOf =
  (tools: ReadonlyArray<Tool>, run: Run): McpRequestHandler =>
  ({ method, params, signal }) => {
    if (method === "server/discover") return { result: discovered };
    if (method === "tools/list") {
      const listed: typeof Listed.Type = {
        tools: tools.map(({ name, description, inputSchema }) => ({
          ...{ name, description, inputSchema },
        })),
      };
      return { result: { ...fresh, ...listed } };
    }
    const call = method === "tools/call" ? readCall(params) : Option.none();
    const { name, arguments: input } = Option.getOrElse(call, () => NoCall);
    const tool = tools.find((one) => one.name === name);
    if (tool === undefined) {
      return { error: { code: -32601, message: "There is no such thing." } };
    }
    return run(
      Effect.map(Effect.exit(tool.run(input)), (exit) => ({
        result: { ...complete, ...answerOf(exit) },
      })),
      { signal },
    );
  };

/** The connection to the harness, closed again with the scope. */
const openWith = (
  provider: McpOverAcpProvider,
  onUpdate: (update: SessionUpdate) => void,
  stream: AcpStream,
) =>
  Effect.acquireRelease(
    Effect.sync(() =>
      client({ name: "app" })
        .onRequest(methods.client.mcp.message, provider.handleRequest)
        .onNotification(methods.client.session.update, ({ params }) =>
          onUpdate(params.update),
        )
        .connect(stream),
    ),
    (connection) => Effect.sync(() => connection.close()),
  );

/** What someone says and shows. */
export interface Words {
  readonly parts: ReadonlyArray<string>;
  readonly pictures: ReadonlyArray<Picture>;
}

/** The same, as ACP has it. */
const promptOf = ({ parts, pictures }: Words): PromptRequest["prompt"] => [
  ...parts.map((text) => ({ ...{ type: "text" as const, text } })),
  ...pictures.map(picturePart),
];

export interface ConnectOptions {
  readonly tools: ReadonlyArray<Tool>;
  readonly onUpdate: (update: SessionUpdate) => void;
  /** For an assistant that isn't ours, and so wasn't told yet. */
  readonly instructions?: string;
}

const isSignedOut = Schema.is(Schema.Struct({ code: Schema.Literal(-32000) }));

/** Begins a session, and has an assistant ask for its sign-in if it must. */
const beginWith = (
  agent: ClientContext,
  start: NewSessionRequest,
  signIn: string | undefined,
) => {
  const begin = Effect.tryPromise({
    try: () => agent.request(methods.agent.session.new, start),
    catch: (cause) => cause,
  });
  return begin.pipe(
    Effect.catchIf(
      (cause) => signIn !== undefined && isSignedOut(cause),
      (cause) =>
        Effect.tryPromise(() =>
          agent.request(methods.agent.authenticate, { methodId: signIn ?? "" }),
        ).pipe(
          // Why it can't be used is the more useful of the two.
          Effect.mapError(() => cause),
          Effect.andThen(begin),
        ),
    ),
  );
};

const startOf = (
  declaration: NewSessionRequest["mcpServers"][number],
  instructions: string | undefined,
): NewSessionRequest => ({
  // ACP comes from editors of code: an app has no folder to work in.
  cwd: "/",
  mcpServers: [declaration],
  ...(instructions !== undefined && {
    systemPrompt: {
      mode: "append",
      content: [{ type: "text", text: instructions }],
    },
  }),
});

/** Starts a conversation with the harness at the other end of `stream`. */
export const connect = Effect.fnUntraced(function* (
  { tools, onUpdate, instructions }: ConnectOptions,
  stream: AcpStream,
  run: Run,
) {
  const provider = new McpOverAcpProvider();
  const { agent } = yield* openWith(provider, onUpdate, stream);
  const server = provider.registerServer(agent, {
    name: "app",
    handler: serverOf(tools, run),
  });
  const { authMethods } = yield* Effect.tryPromise({
    try: () =>
      agent.request(methods.agent.initialize, {
        protocolVersion: PROTOCOL_VERSION,
        clientCapabilities: {},
      }),
    catch: (cause) => cause,
  });
  const { sessionId } = yield* beginWith(
    agent,
    startOf(server.declaration, instructions),
    authMethods?.[0]?.id,
  );
  return {
    /** Ends when all is done, with the reason that it ended. */
    prompt: (words: Words) =>
      Effect.tryPromise({
        try: () => {
          const asked: PromptRequest = { sessionId, prompt: promptOf(words) };
          return agent.request(methods.agent.session.prompt, asked);
        },
        catch: (cause) => cause,
      }).pipe(Effect.map(({ stopReason }) => stopReason)),
    cancel: Effect.promise(() =>
      agent.notify(methods.agent.session.cancel, { sessionId }),
    ),
  };
});
