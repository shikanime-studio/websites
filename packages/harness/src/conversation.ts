import type {
  AnyMessage,
  SessionUpdate,
} from "@agentclientprotocol/sdk/unstable";
import type * as WorkerService from "@shikanime-studio/std/worker-service";
import type { Scope } from "effect";
import type { Options as SessionOptions } from "./internal/acp/session";
import type { Run } from "./internal/run";
import type { Model } from "./model";
import type { Outside } from "./outside";
import type { OwnKey } from "./own-key";
import type { ReplyLimits } from "./reply";
import type { Picture, Tool } from "./tool";
import { Effect, FiberSet, Option, Queue, Schema, Stream } from "effect";
import { connect } from "./internal/acp/app-side";
import { TextPart, Why } from "./internal/acp/messages";
import { thinkInWorker } from "./internal/in-worker";
import { isPlanRefused, isSignedOut, open, watched } from "./internal/outside";
import { ModelFailed } from "./model";
import { usualRemembered, usualReply, usualRounds } from "./usual";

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
  /** One that answers here, a key to one at a provider, or an assistant. */
  readonly model: Model | OwnKey | Outside;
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
  /** How far a model at a provider may go for one reply. */
  readonly reply?: ReplyLimits;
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

/** What a failed ask says of itself, in the words of ours or of ACP. */
const reasonOf = (cause: unknown): ModelFailed["reason"] => {
  if (isSignedOut(cause)) return "signedOut";
  const data = cause instanceof Error && "data" in cause ? cause.data : null;
  if (isPlanRefused(data)) return "signedOut";
  return isWhy(data) ? data.reason : "broken";
};

const failed = (cause: unknown): ModelFailed =>
  cause instanceof ModelFailed
    ? cause
    : new ModelFailed({
        reason: reasonOf(cause),
        message: cause instanceof Error ? cause.message : String(cause),
      });

/** Large, so a page that leaves it to a worker never loads it. */
const loadThink = Effect.tryPromise({
  try: () => import("./internal/think"),
  catch: failed,
});

type Ours = Model | OwnKey;

/** The harness here or in a worker, and the end of it that is for the app. */
const startOurs = Effect.fnUntraced(function* (
  model: Ours,
  options: SessionOptions,
  { run, spawn }: { readonly run: Run } & Pick<Options, "spawn">,
) {
  const toHarness = new TransformStream<AnyMessage, AnyMessage>();
  const toApp = new TransformStream<AnyMessage, AnyMessage>();
  const harness = { readable: toHarness.readable, writable: toApp.writable };
  if (spawn && "key" in model) {
    yield* thinkInWorker(spawn, model, options, harness);
  } else {
    const { think } = yield* loadThink;
    think(model, options, harness, run);
  }
  return { readable: toApp.readable, writable: toHarness.writable };
});

/** Without the tools, and what is said beside an answer, such as a warning. */
const isOfAnswer = (update: SessionUpdate) =>
  update.sessionUpdate === "agent_message_chunk" && Boolean(update.messageId);

type Tell = (event: Event) => void;

/** An assistant, which goes by rounds and a memory of its own. */
const connectOutside = (
  model: Outside,
  { instructions, tools }: Pick<Options, "instructions" | "tools">,
  { run, tell }: { readonly run: Run; readonly tell: Tell },
) =>
  Effect.flatMap(open(model), (stream) =>
    connect(
      {
        instructions,
        tools: watched(tools, tell),
        onUpdate: (update) => {
          if (isOfAnswer(update)) Option.map(eventOf(update), tell);
        },
      },
      stream,
      run,
    ),
  );

/**
 * A conversation, whose tools stay in the page. Both sides of it talk over ACP,
 * so that the harness can move to a server, or another one take its place.
 */
export const make = Effect.fnUntraced(function* ({
  mostRounds = usualRounds,
  remembers = usualRemembered,
  reply = usualReply,
  model,
  instructions,
  tools,
  spawn,
}: Options): Effect.fn.Return<Conversation, ModelFailed, Scope.Scope> {
  const run = yield* FiberSet.makeRuntimePromise();
  let hear: Tell = () => undefined;
  const tell: Tell = (event) => hear(event);
  const onUpdate = (update: SessionUpdate) => {
    Option.map(eventOf(update), tell);
  };
  const options = { instructions, mostRounds, remembers, reply };
  const connected = yield* (
    "start" in model
      ? connectOutside(model, { instructions, tools }, { run, tell })
      : Effect.flatMap(
          startOurs(model, options, { run, ...(spawn && { spawn }) }),
          (stream) => connect({ tools, onUpdate }, stream, run),
        )
  ).pipe(Effect.mapError(failed));
  return {
    ask: ({ text, situation, pictures = [] }) =>
      Stream.callback<Event, ModelFailed>((queue) =>
        Effect.gen(function* () {
          hear = (event) => Queue.offerUnsafe(queue, event);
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
