import type { Declaration } from "../declaration";
import type { Call } from "../internal/contract";
import type { Kept, Outgoing, Settings } from "../primitives";
import type { Part, Shown, Tools, Uses, Written } from "../written";
import { BrowserWorker } from "@effect/platform-browser";
import { Cause, Effect, Layer, Option, Schema, Stream } from "effect";
import { RpcClient } from "effect/rpc";
import { CheckName, ModuleRpcs } from "../internal/contract";
import { declarationOf, shownFrom } from "../written";

/**
 * What stands before the code of a module, in the worker in the seal. It turns
 * what the module calls into questions to the app. Nothing is guarded here: the
 * module could change all of this. The app checks whatever comes out.
 */

/** The app's end, as Effect takes it: this worker, seen from inside. */
function portToApp(): MessagePort {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = ({ data }) => postMessage(data);
  onmessage = ({ data }) => port1.postMessage(data);
  return port2;
}

const protocol = Layer.provide(
  // A module waits for several answers at once.
  RpcClient.layerProtocolWorker({ size: 1, concurrency: Infinity }),
  BrowserWorker.layer(portToApp),
);

type App = Effect.Success<ReturnType<typeof connect>>;
const connect = () => RpcClient.make(ModuleRpcs);

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** Code of the module. What goes wrong in it is told, and it goes on. */
const followed = (app: App, run: () => unknown) =>
  Effect.tryPromise(async () => await run()).pipe(
    Effect.catch(({ cause }) => app.trouble({ message: messageOf(cause) })),
  );

const asJson = Schema.decodeUnknownOption(Schema.Json);

/** What it answers, as the app can take it: nothing is no answer either. */
const answerOf = (value: unknown) =>
  Effect.fromOption(
    Option.orElse(asJson(value), () =>
      value === undefined ? Option.some(null) : Option.none(),
    ),
  ).pipe(Effect.mapError(() => new Error("It gave back what is no JSON")));

/** Runs one of its tools, and tells the app what came of it. */
const answers = (
  app: App,
  { tools = [] }: Written,
  fade: Tools,
  { id, tool, input }: Call,
) =>
  Effect.tryPromise(
    async () => await tools.find(({ name }) => name === tool)?.run(fade, input),
  ).pipe(
    Effect.mapError(({ cause }) => cause),
    Effect.flatMap(answerOf),
    Effect.match({
      onSuccess: (value) => ({ _tag: "done" as const, value }),
      onFailure: (error) => ({
        _tag: "failed" as const,
        message: messageOf(error),
      }),
    }),
    Effect.flatMap((answer) => app.answered({ id, answer })),
  );

/** What the module calls, as promises. */
const toolsFor = (app: App, show: (shown: Shown) => void) => ({
  look: () => Effect.runPromise(app.look()),
  know: () => Effect.runPromise(app.know()),
  edit: (settings: Settings) => Effect.runPromise(app.edit({ settings })),
  send: (outgoing: Outgoing) => Effect.runPromise(app.send(outgoing)),
  kept: () => Effect.runPromise(app.kept()),
  keep: (kept: Kept) => Effect.runPromise(app.keep({ kept })),
  show: (parts: ReadonlyArray<Part>) => {
    const shown = shownFrom(parts);
    show(shown);
    return Effect.runPromise(app.show({ panel: shown.panel }));
  },
});

const runs = Effect.fnUntraced(function* (
  written: Written,
  declaration: Declaration,
) {
  const app = yield* connect();
  const { beat } = yield* app.declare(declaration);
  let uses: Uses = new Map();
  const tools = toolsFor(app, (shown) => {
    uses = shown.uses;
  });
  const listens = app.used().pipe(
    Stream.mapEffect((used) => followed(app, () => uses.get(used.id)?.(used)), {
      concurrency: "unbounded",
      unordered: true,
    }),
    Stream.runDrain,
  );
  const beats = Effect.forever(Effect.andThen(app.alive(), Effect.sleep(beat)));
  const starts = followed(app, () => written.start?.(tools)).pipe(
    Effect.andThen(
      Stream.runForEach(app.calls(), (call) =>
        answers(app, written, tools, call),
      ),
    ),
  );
  yield* Effect.all([listens, beats, starts], { concurrency: "unbounded" });
});

/** Stops the worker with this error, which the frame then tells the app. */
const breakWith = (error: unknown) =>
  Effect.sync(() => {
    queueMicrotask(() => {
      throw error;
    });
  });

let isDefined = false;

/** The one name that a module finds here. */
Reflect.set(globalThis, "define", (written: Written) => {
  isDefined = true;
  const declaration = declarationOf(written);
  Effect.runFork(
    runs(written, declaration).pipe(
      Effect.scoped,
      Effect.provide(protocol),
      Effect.catchCause((cause) => breakWith(Cause.squash(cause))),
    ),
  );
});

/** Called after the code of the module, which else would only be silent. */
Reflect.set(globalThis, CheckName, () => {
  if (!isDefined) throw new Error("It never calls define");
});
