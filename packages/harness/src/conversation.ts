import type {
  AnyMessage,
  SessionUpdate,
} from "@agentclientprotocol/sdk/unstable";
import type * as WorkerService from "@shikanime-studio/std/worker-service";
import type { Scope } from "effect";
import type { Model } from "./model";
import type { OwnKey } from "./own-key";
import type { Picture, Tool } from "./tool";
import { Effect, FiberSet, Option, Queue, Schema, Stream } from "effect";
import { connect } from "./internal/acp/app-side";
import { TextPart, Why } from "./internal/acp/messages";
import { thinkInWorker } from "./internal/in-worker";
import { ModelFailed } from "./model";
import {
  usualRemembered,
  usualRounds,
  usualShareOfRoom,
  usualSumsUpAt,
} from "./usual";

/** What happens while an ask is being done, in order. */
export type Event =
  /** Some more words of a message, as they are written. */
  | {
      readonly _tag: "Said";
      readonly message: string;
      readonly text: string;
    }
  | {
      readonly _tag: "Called";
      readonly id: string;
      readonly tool: string;
      readonly input: unknown;
    }
  | {
      readonly _tag: "Finished";
      readonly id: string;
      readonly outcome: "done" | "refused";
      /** What the tool was given, unless it was refused before that. */
      readonly input: unknown;
      readonly text: string;
    }
  /** The model would have gone on, and was not let. Always the last one. */
  | { readonly _tag: "CutShort" };

/** What a person asks for, and what the model has to know to do it. */
export interface Ask {
  readonly text: string;
  /** How things are now, such as where the sliders are. */
  readonly situation: string;
  /** Only for a model that sees them. */
  readonly pictures?: ReadonlyArray<Picture>;
}

export interface Conversation {
  /** One at a time. It stops when nobody listens any more. */
  readonly ask: (ask: Ask) => Stream.Stream<Event, ModelFailed>;
}

export interface Options {
  /** One that answers here, or a key to one at a provider. */
  readonly model: Model | OwnKey;
  /** What it is here for, in every ask. */
  readonly instructions: string;
  readonly tools: ReadonlyArray<Tool>;
  /**
   * Starts a web worker that answers with `layer` of `harness/worker`, where a
   * model at a provider is then asked. Without it, all is done right here. So it
   * is for a model of ours, as the browser's own is only there for a page.
   */
  readonly spawn?: WorkerService.Options["spawn"];
  /** How often the model is asked for one ask of the person. */
  readonly mostRounds?: number;
  /** How many asks a small model remembers, the one at hand included. */
  readonly remembers?: number;
  /**
   * From how many tokens on a model at a provider sums up what was said, before
   * the next ask.
   */
  readonly sumsUpAt?: number;
  /** The same by how much of its room is full, for one with less of it. */
  readonly shareOfRoom?: number;
}

const isTextPart = Schema.is(TextPart);
const isWhy = Schema.is(Why);

const eventOf = (update: SessionUpdate): Option.Option<Event> => {
  switch (update.sessionUpdate) {
    case "agent_message_chunk":
      return isTextPart(update.content)
        ? Option.some({
            ...{ _tag: "Said", text: update.content.text },
            message: update.messageId ?? "",
          })
        : Option.none();
    case "tool_call":
      return Option.some({
        ...{ _tag: "Called", id: update.toolCallId, tool: update.title },
        input: update.rawInput,
      });
    case "tool_call_update":
      return Option.some({
        ...{ _tag: "Finished", id: update.toolCallId },
        input: update.rawInput,
        outcome: update.status === "failed" ? "refused" : "done",
        text: (update.content ?? [])
          .flatMap((part) =>
            part.type === "content" && isTextPart(part.content)
              ? [part.content.text]
              : [],
          )
          .join("\n"),
      });
    default:
      return Option.none();
  }
};

const failed = (cause: unknown): ModelFailed => {
  const data = cause instanceof Error && "data" in cause ? cause.data : null;
  return new ModelFailed({
    reason: isWhy(data) ? data.reason : "broken",
    message: cause instanceof Error ? cause.message : String(cause),
  });
};

/** Large, so a page that leaves it to a worker never loads it. */
const loadThink = Effect.tryPromise({
  try: () => import("./internal/think"),
  catch: failed,
});

/** With what this package does for what the app leaves open. */
const withUsual = ({
  instructions,
  mostRounds = usualRounds,
  remembers = usualRemembered,
  sumsUpAt = usualSumsUpAt,
  shareOfRoom = usualShareOfRoom,
}: Omit<Options, "model" | "spawn" | "tools">) => ({
  ...{ instructions, mostRounds, remembers, sumsUpAt, shareOfRoom },
});

/**
 * A conversation, whose tools stay in the page. Both sides of it talk over ACP,
 * so that the harness can move to a server, or another one take its place.
 */
export const make = Effect.fnUntraced(function* ({
  model,
  tools,
  spawn,
  ...told
}: Options): Effect.fn.Return<Conversation, ModelFailed, Scope.Scope> {
  const run = yield* FiberSet.makeRuntimePromise();
  const toHarness = new TransformStream<AnyMessage, AnyMessage>();
  const toApp = new TransformStream<AnyMessage, AnyMessage>();
  let onUpdate: (update: SessionUpdate) => void = () => undefined;
  const options = withUsual(told);
  const harness = { readable: toHarness.readable, writable: toApp.writable };
  if (spawn && "key" in model) {
    yield* thinkInWorker(spawn, model, options, harness);
  } else {
    const { think } = yield* loadThink;
    think(model, options, harness, run);
  }
  const connected = yield* connect(
    tools,
    (update) => onUpdate(update),
    { readable: toApp.readable, writable: toHarness.writable },
    run,
  ).pipe(Effect.mapError(failed));
  return {
    ask: ({ text, situation, pictures = [] }) =>
      Stream.callback<Event, ModelFailed>((queue) =>
        Effect.gen(function* () {
          onUpdate = (update) =>
            Option.map(eventOf(update), (event) =>
              Queue.offerUnsafe(queue, event),
            );
          const ending = yield* connected.prompt({
            ...{ parts: [situation, text], pictures },
          });
          if (ending === "max_turn_requests") {
            yield* Queue.offer(queue, { _tag: "CutShort" });
          }
          yield* Queue.end(queue);
        }).pipe(
          Effect.onInterrupt(() => connected.cancel),
          Effect.catch((cause) => Queue.fail(queue, failed(cause))),
        ),
      ),
  };
});
