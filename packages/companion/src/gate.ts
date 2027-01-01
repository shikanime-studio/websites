import type { Assistant } from "./assistants";
import type { AcpMessage } from "./messages";
import { Option, Schema } from "effect";
import { ToolServer } from "./assistants";

/**
 * Stands between the page and the assistant, and reads every message. A page
 * could be made to say anything, and so could an assistant that read something
 * bad. So only what a conversation needs gets through, and the rest is refused
 * here. Nothing in it waits or changes anything outside.
 */

export interface Passed {
  readonly toAgent: ReadonlyArray<AcpMessage>;
  readonly toPage: ReadonlyArray<AcpMessage>;
}

export interface Gate {
  readonly fromPage: (message: AcpMessage) => Passed;
  readonly fromAgent: (message: AcpMessage) => Passed;
}

const Id = Schema.Union([Schema.String, Schema.Finite]);
type Id = typeof Id.Type;

const Request = Schema.Struct({
  id: Id,
  method: Schema.String,
  params: Schema.optionalKey(Schema.Unknown),
});
type Request = typeof Request.Type;
const Notice = Schema.Struct({
  id: Schema.optionalKey(Schema.Undefined),
  method: Schema.String,
  params: Schema.optionalKey(Schema.Unknown),
});
const Answer = Schema.Struct({
  id: Id,
  method: Schema.optionalKey(Schema.Undefined),
  result: Schema.optionalKey(Schema.Unknown),
  error: Schema.optionalKey(Schema.Unknown),
});

const TextPart = Schema.Struct({
  type: Schema.Literal("text"),
  text: Schema.String,
});
const PicturePart = Schema.Struct({
  type: Schema.Literal("image"),
  data: Schema.String,
  mimeType: Schema.String,
});
/** A link to a file is no part of this: the assistant would open it. */
const Prompt = Schema.Struct({
  sessionId: Schema.String,
  prompt: Schema.Array(Schema.Union([TextPart, PicturePart])),
});
const NewSession = Schema.Struct({
  mcpServers: Schema.Array(
    Schema.Struct({
      type: Schema.Literal("acp"),
      serverId: Schema.String,
    }),
  ),
  systemPrompt: Schema.optionalKey(
    Schema.Struct({ content: Schema.Array(TextPart) }),
  ),
});
const Stop = Schema.Struct({ sessionId: Schema.String });

/** Codex names the server of a tool, and Claude has it in the name. */
const ToolUse = Schema.Struct({
  update: Schema.Union([
    Schema.Struct({
      toolCallId: Schema.String,
      rawInput: Schema.Struct({ server: Schema.Literal(ToolServer) }),
      _meta: Schema.Struct({ is_mcp_tool_call: Schema.Literal(true) }),
    }),
    Schema.Struct({
      toolCallId: Schema.String,
      name: Schema.String.check(
        Schema.isPattern(new RegExp(`^mcp__${ToolServer}__`)),
      ),
    }),
  ]),
});
const Permission = Schema.Struct({
  toolCall: Schema.Struct({ toolCallId: Schema.String }),
  options: Schema.Array(
    Schema.Struct({ optionId: Schema.String, kind: Schema.String }),
  ),
});

const NotFound = -32601;
const Invalid = -32602;

const Nothing: Passed = { toAgent: [], toPage: [] };
const toAgent = (message: AcpMessage): Passed => ({
  ...Nothing,
  toAgent: [{ jsonrpc: "2.0", ...message }],
});
const toPage = (message: AcpMessage): Passed => ({
  ...Nothing,
  toPage: [{ jsonrpc: "2.0", ...message }],
});

const refusal = (id: Id, code: number): AcpMessage => ({
  id,
  error: { code, message: "The companion does not let this through." },
});

/** All that is said, as one text. So none begins with "/", which is a command. */
const promptOf = ({ sessionId, prompt }: typeof Prompt.Type) => ({
  sessionId,
  prompt: [
    {
      type: "text",
      text: [
        "Asked in the app:",
        ...prompt.flatMap((part) => (part.type === "text" ? [part.text] : [])),
      ].join("\n\n"),
    },
    ...prompt.filter(({ type }) => type === "image"),
  ],
});

interface GateOptions {
  readonly assistant: Assistant;
  /** An empty folder. What a page names as its folder is not looked at. */
  readonly folder: string;
}

const sessionOf = (
  { mcpServers, systemPrompt }: typeof NewSession.Type,
  { assistant, folder }: GateOptions,
) => ({
  cwd: folder,
  mcpServers: mcpServers.slice(0, 1).map(({ type, serverId }) => ({
    ...{ type, serverId, name: ToolServer },
  })),
  ...(systemPrompt && {
    systemPrompt: {
      mode: assistant.instructions,
      content: systemPrompt.content,
    },
  }),
  _meta: assistant.session,
});

/** What the page asks for, as the assistant may hear it. */
const paramsFor = (options: GateOptions) => {
  const { signIn } = options.assistant;
  const fixed = (params: unknown) => () => Option.some(params);
  const read =
    <A>(schema: Schema.Decoder<A>, params: (input: A) => unknown) =>
    (given: unknown) =>
      Option.map(Schema.decodeUnknownOption(schema)(given), params);
  return new Map<string, (given: unknown) => Option.Option<unknown>>([
    ["initialize", fixed({ protocolVersion: 1, clientCapabilities: {} })],
    ["session/new", read(NewSession, (given) => sessionOf(given, options))],
    ["session/prompt", read(Prompt, promptOf)],
    ...(signIn === null
      ? []
      : [["authenticate", fixed({ methodId: signIn })] as const]),
  ]);
};

/** Yes, once, to the tools of the page, and no to all else. */
const decisionOf = (
  { toolCall, options }: typeof Permission.Type,
  own: ReadonlySet<string>,
) => {
  const wanted = own.has(toolCall.toolCallId) ? "allow_once" : "reject_once";
  const option = options.find(({ kind }) => kind === wanted);
  return option
    ? { outcome: "selected", optionId: option.optionId }
    : { outcome: "cancelled" };
};

const isRequest = Schema.is(Request);
const isNotice = Schema.is(Notice);
const isAnswer = Schema.is(Answer);
const readStop = Schema.decodeUnknownOption(Stop);
const readUse = Schema.decodeUnknownOption(ToolUse);
const readPermission = Schema.decodeUnknownOption(Permission);

/** Lets an answer through once, and only to what was asked. */
const makeAsked = () => {
  const ids = new Set<Id>();
  return { add: (id: Id) => ids.add(id), take: (id: Id) => ids.delete(id) };
};

/** Hears what the page says. */
const listenToPage = (
  options: GateOptions,
  asked: Readonly<Record<"page" | "agent", ReturnType<typeof makeAsked>>>,
): Gate["fromPage"] => {
  const known = paramsFor(options);
  const request = ({ id, method, params }: Request) => {
    const read = known.get(method);
    if (!read) return toPage(refusal(id, NotFound));
    return Option.match(read(params), {
      onNone: () => toPage(refusal(id, Invalid)),
      onSome: (allowed) => {
        asked.page.add(id);
        return toAgent({ id, method, params: allowed });
      },
    });
  };
  return (message) => {
    if (isRequest(message)) return request(message);
    if (isAnswer(message)) {
      return asked.agent.take(message.id) ? toAgent(message) : Nothing;
    }
    const stop = readStop(message.params);
    return message.method === "session/cancel" && Option.isSome(stop)
      ? toAgent({ method: message.method, params: stop.value })
      : Nothing;
  };
};

/** Hears what the assistant says. */
const listenToAgent = (
  asked: Readonly<Record<"page" | "agent", ReturnType<typeof makeAsked>>>,
): Gate["fromAgent"] => {
  /** The uses of the page's own tools, which the assistant told of. */
  const own = new Set<string>();
  const request = (message: Request) => {
    const { id, method, params } = message;
    if (method === "mcp/message") {
      asked.agent.add(id);
      return toPage({ id, method, params });
    }
    const permission = readPermission(params);
    return method === "session/request_permission" && Option.isSome(permission)
      ? toAgent({ id, result: { outcome: decisionOf(permission.value, own) } })
      : toAgent(refusal(id, NotFound));
  };
  return (message) => {
    if (isRequest(message)) return request(message);
    if (isAnswer(message)) {
      return asked.page.take(message.id) ? toPage(message) : Nothing;
    }
    if (!isNotice(message) || message.method !== "session/update") {
      return Nothing;
    }
    const use = readUse(message.params);
    if (Option.isSome(use)) own.add(use.value.update.toolCallId);
    return toPage({ method: message.method, params: message.params });
  };
};

/** One for each conversation. */
export function makeGate(options: GateOptions): Gate {
  const asked = { page: makeAsked(), agent: makeAsked() };
  return {
    fromPage: listenToPage(options, asked),
    fromAgent: listenToAgent(asked),
  };
}
