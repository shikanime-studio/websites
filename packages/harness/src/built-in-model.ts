import type { Prompt } from "./internal/prompt";
import type { Model, Reply, Turn } from "./model";
import type { Picture } from "./tool";
import { Effect, Queue, Result, Schema, Stream } from "effect";
import { Base64 } from "effect/encoding";
import { constraintOf, promptsOf } from "./internal/prompt";
import { Call, ModelFailed } from "./model";

/**
 * Chrome's own model, through the Prompt API. It runs on the device, and only on
 * a page: workers have no way to it.
 */

const Availability = Schema.Literals([
  "unavailable",
  "downloadable",
  "downloading",
  "available",
]);
/** Whether it can answer, or would after a download of some gigabytes. */
export type Availability = typeof Availability.Type;

interface Session {
  readonly prompt: (
    asked: string | ReadonlyArray<object>,
    options: {
      readonly responseConstraint: object;
      readonly omitResponseConstraintInput: boolean;
      readonly signal: AbortSignal;
    },
  ) => Promise<unknown>;
  readonly destroy: () => void;
}

interface Expected {
  readonly expectedInputs: ReadonlyArray<object>;
  readonly expectedOutputs: ReadonlyArray<object>;
}

/** As much of the Prompt API as is used here. TypeScript has no types of it. */
interface PromptApi {
  readonly availability: (options: Expected) => Promise<unknown>;
  readonly create: (
    options: Expected & {
      readonly initialPrompts?: ReadonlyArray<object>;
      readonly monitor?: (target: EventTarget) => void;
      readonly signal: AbortSignal;
    },
  ) => Promise<Session>;
}

declare global {
  // eslint-disable-next-line vars-on-top
  var LanguageModel: PromptApi | undefined;
}

/** Which languages people write to it in, as `en`. */
export interface Options {
  readonly languages: ReadonlyArray<string>;
  /** Whether it is shown pictures too, which not every browser can. */
  readonly seesPictures?: boolean;
}

const expected = ({ languages, seesPictures }: Options): Expected => ({
  expectedInputs: [
    { type: "text", languages },
    ...(seesPictures ? [{ type: "image" }] : []),
  ],
  expectedOutputs: [{ type: "text", languages }],
});

const failed = (cause: unknown): ModelFailed =>
  new ModelFailed({
    reason:
      cause instanceof Error && cause.name === "QuotaExceededError"
        ? "tooLong"
        : "broken",
    message: cause instanceof Error ? cause.message : String(cause),
  });

const api = Effect.suspend(() =>
  globalThis.LanguageModel === undefined
    ? Effect.fail(
        new ModelFailed({
          reason: "missing",
          message: "This browser has no model of its own.",
        }),
      )
    : Effect.succeed(globalThis.LanguageModel),
);

/** A browser that says something unknown is taken as one without a model. */
export const availability = (options: Options): Effect.Effect<Availability> =>
  api.pipe(
    Effect.flatMap((prompts) =>
      Effect.tryPromise(() => prompts.availability(expected(options))),
    ),
    Effect.flatMap(Schema.decodeUnknownEffect(Availability)),
    Effect.orElseSucceed(() => "unavailable" as const),
  );

const Progress = Schema.Struct({ loaded: Schema.Finite });
const isProgress = Schema.is(Progress);

const destroy = (session: Session) => Effect.sync(() => session.destroy());

/**
 * Has the browser get its model, and says how much of it is there, up to 1. The
 * browser only does so right after the person pressed something.
 */
export const download = (
  options: Options,
): Stream.Stream<number, ModelFailed> =>
  Stream.callback<number, ModelFailed>((queue) =>
    api.pipe(
      Effect.flatMap((prompts) =>
        Effect.tryPromise({
          try: (signal) =>
            prompts.create({
              ...expected(options),
              signal,
              monitor: (target) =>
                target.addEventListener("downloadprogress", (event) => {
                  if (isProgress(event)) Queue.offerUnsafe(queue, event.loaded);
                }),
            }),
          catch: failed,
        }),
      ),
      Effect.flatMap(destroy),
      Effect.matchCauseEffect({
        onFailure: (cause) => Queue.failCause(queue, cause),
        onSuccess: () => Queue.end(queue),
      }),
    ),
  );

const Written = Schema.fromJsonString(
  Schema.Struct({ calls: Schema.Array(Call), say: Schema.String }),
);

const pieceOf = ({ data, mimeType }: Picture) =>
  Result.match(Base64.decode(data), {
    onFailure: () => [],
    onSuccess: (bytes) => [
      {
        type: "image",
        value: new Blob([new Uint8Array(bytes)], { type: mimeType }),
      },
    ],
  });

/** As the browser takes it: words alone stay as they are. */
const toldAs = ({ role, content, pictures }: Prompt): object => ({
  role,
  content:
    pictures.length === 0
      ? content
      : [...pictures.flatMap(pieceOf), { type: "text", value: content }],
});

const reply = ({ languages, seesPictures = false }: Options) =>
  Effect.fn("BuiltInModel.reply")(function* (turn: Turn) {
    const prompts = yield* api;
    const { before, last } = promptsOf(turn);
    const isShown = [...before, last].some(({ pictures }) => pictures.length);
    // To see takes more memory, so it is asked for only when there is a picture.
    const options = { languages, seesPictures: seesPictures && isShown };
    // A session of its own each time: a transcript is all there is to know.
    const session = yield* Effect.acquireRelease(
      Effect.tryPromise({
        try: (signal) =>
          prompts.create({
            ...expected(options),
            initialPrompts: before.map(toldAs),
            signal,
          }),
        catch: failed,
      }),
      destroy,
    );
    const written = yield* Effect.tryPromise({
      try: (signal) =>
        session.prompt(last.pictures.length ? [toldAs(last)] : last.content, {
          responseConstraint: constraintOf(turn.tools),
          // The tools are in the instructions, in fewer words.
          omitResponseConstraintInput: true,
          signal,
        }),
      catch: failed,
    });
    const { calls, say } = yield* Schema.decodeUnknownEffect(Written)(
      written,
    ).pipe(
      Effect.mapError(
        ({ message }) => new ModelFailed({ reason: "unreadable", message }),
      ),
    );
    return { calls, text: say } satisfies Reply;
  }, Effect.scoped);

/** Answers with the model of the browser, once that is there. */
export const make = (options: Options): Model => ({
  id: "built-in",
  seesPictures: options.seesPictures ?? false,
  reply: reply(options),
});
