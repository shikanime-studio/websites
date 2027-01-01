import type { StreamFn } from "@earendil-works/pi-agent-core";
import type {
  Api,
  AssistantMessage,
  ImageContent,
  Message,
  Model as PiModel,
  TextContent,
  TranscriptContext,
} from "@earendil-works/pi-ai";
import type { Model, Reply, Message as Said, Turn } from "../model";
import type { Picture } from "../tool";
import type { Run } from "./run";
import type { Thinker } from "./thinker";
import { createAssistantMessageEventStream } from "@earendil-works/pi-ai";
import { Cause, Effect, Exit } from "effect";
import { ModelFailed } from "../model";

/** A model of ours, as Pi asks one. */

const textOf = (
  content: string | ReadonlyArray<{ readonly type: string }>,
): string =>
  typeof content === "string"
    ? content
    : content
        .map((part) =>
          "text" in part && typeof part.text === "string" ? part.text : "",
        )
        .join("");

const picturesOf = (
  content: string | ReadonlyArray<TextContent | ImageContent>,
): { readonly pictures?: ReadonlyArray<Picture> } => {
  const pictures = (typeof content === "string" ? [] : content).flatMap(
    (part) =>
      part.type === "image"
        ? [{ data: part.data, mimeType: part.mimeType }]
        : [],
  );
  return pictures.length === 0 ? {} : { pictures };
};

const saidIn = (message: Message): ReadonlyArray<Said> => {
  switch (message.role) {
    case "user":
      return [
        {
          ...{ _tag: "Asked", text: textOf(message.content) },
          ...picturesOf(message.content),
        },
      ];
    case "assistant":
      return [
        {
          _tag: "Replied",
          text: textOf(message.content),
          calls: message.content.flatMap((part) =>
            part.type === "toolCall"
              ? [{ tool: part.name, input: part.arguments }]
              : [],
          ),
        },
      ];
    case "toolResult":
      return [
        {
          _tag: "Answered",
          tool: message.toolName,
          text: textOf(message.content),
          ...picturesOf(message.content),
          outcome: message.isError ? "refused" : "done",
        },
      ];
    default:
      return [];
  }
};

/** Pi says in its transcript which tools there are, and when that changes. */
export function turnOf({ messages }: TranscriptContext): Turn {
  const instructions: Array<string> = [];
  const tools = new Map<string, Turn["tools"][number]>();
  for (const message of messages) {
    if (message.role !== "system") continue;
    const text = textOf(message.content);
    if (text !== "") instructions.push(text);
    for (const { name } of message.toolsRemoved ?? []) tools.delete(name);
    for (const { name, description, parameters } of message.toolsAdded ?? []) {
      tools.set(name, { name, description, inputSchema: { ...parameters } });
    }
  }
  return {
    instructions: instructions.join("\n"),
    tools: [...tools.values()],
    messages: messages.flatMap(saidIn),
  };
}

const NoUsage: AssistantMessage["usage"] = {
  ...{ input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0 },
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
};

/** What Pi keeps of a model. It costs nothing, and has no address. */
const piModel = ({ id, seesPictures = false }: Model): PiModel<Api> => ({
  ...{ id, name: id, api: "shikanime-harness", provider: "shikanime-studio" },
  ...{ baseUrl: "", reasoning: false },
  input: seesPictures ? ["text", "image"] : ["text"],
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  // Only used by what sums up long conversations, which is not here.
  ...{ contextWindow: 8192, maxTokens: 2048 },
});

const contentOf = ({ text, calls }: Reply): AssistantMessage["content"] => [
  ...(text === "" ? [] : [{ type: "text" as const, text }]),
  ...calls.map(({ tool, input }) => ({
    ...{ type: "toolCall" as const, id: crypto.randomUUID() },
    ...{ name: tool, arguments: input },
  })),
];

/** Pi wants a stream that never fails: a failure is a message like others. */
const streamOf =
  (model: Model, run: Run): StreamFn =>
  (info, context, options) => {
    const stream = createAssistantMessageEventStream();
    const message: AssistantMessage = {
      ...{ role: "assistant", content: [], usage: NoUsage },
      ...{ api: info.api, provider: info.provider, model: info.id },
      ...{ stopReason: "pending", timestamp: Date.now() },
    };
    const succeeded = (reply: Reply) => {
      const reason = reply.calls.length > 0 ? "toolUse" : "stop";
      const content = contentOf(reply);
      const partial = { ...message, content };
      stream.push({ type: "start", partial: message });
      if (reply.text !== "") {
        const said = { contentIndex: 0, partial };
        stream.push({ ...{ type: "text_start", ...said } });
        stream.push({ ...{ type: "text_delta", ...said, delta: reply.text } });
        stream.push({ ...{ type: "text_end", ...said, content: reply.text } });
      }
      stream.push({
        ...{ type: "done", reason },
        message: { ...message, content, stopReason: reason },
      });
    };
    const failed = (cause: Cause.Cause<unknown>) => {
      const reason = Cause.hasInterruptsOnly(cause) ? "aborted" : "error";
      const errorMessage = Cause.pretty(cause);
      stream.push({
        ...{ type: "error", reason },
        error: { ...message, stopReason: reason, errorMessage },
      });
    };
    const { signal } = options ?? {};
    // Pi has been told by then: what is left is that it was interrupted.
    run(
      Effect.suspend(() => model.reply(turnOf(context))).pipe(
        Effect.onExit((exit) =>
          Effect.sync(() =>
            Exit.match(exit, { onSuccess: succeeded, onFailure: failed }),
          ),
        ),
      ),
      { signal },
    ).catch(() => undefined);
    return stream;
  };

/** A model of ours, for Pi to ask. */
export function written(model: Model, run: Run): Thinker {
  let failure = new ModelFailed({ reason: "broken", message: "No reply" });
  const watched: Model = {
    ...model,
    reply: (turn) =>
      Effect.tapError(model.reply(turn), (failed) =>
        Effect.sync(() => {
          failure = failed;
        }),
      ),
  };
  return {
    ...{ info: piModel(model), streamFn: streamOf(watched, run) },
    ...{ isForgetful: true, failure: () => failure },
  };
}
