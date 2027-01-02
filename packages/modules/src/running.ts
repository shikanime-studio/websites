/// <reference path="./virtual.d.ts" />
import type { Capability } from "./capability";
import type { Declaration } from "./declaration";
import type { Answer, Gate, Question } from "./gate";
import type { NotAnswered } from "./internal/calls";
import type { Panel, Used } from "./panel";
import type { Kept, Outgoing, Primitives, Settings } from "./primitives";
import { BrowserWorkerRunner } from "@effect/platform-browser";
import { sealedPort } from "@shikanime-studio/effects/seal";
import {
  Deferred,
  Duration,
  Effect,
  Layer,
  PubSub,
  Queue,
  Schema,
  Stream,
  SubscriptionRef,
} from "effect";
import { RpcServer } from "effect/rpc";
import { make as makeGate } from "./gate";
import { appPort } from "./internal/app-port";
import {
  callHandlers,
  callIn,
  editOnce,
  makeCalls,
  whileAsking,
} from "./internal/calls";
import { CheckName, ModuleRpcs } from "./internal/contract";

export { NotAnswered } from "./internal/calls";

/** Why a module does not run any more, or never did. */
export class Stopped extends Schema.TaggedError<Stopped>()("Stopped", {
  /**
   * `broken`: its code can't be run. `silent`: it is stuck, or used up its
   * memory. `unavailable`: what runs modules could not be loaded.
   */
  reason: Schema.Literals(["broken", "silent", "unavailable"]),
  message: Schema.String,
}) {}

/** What a module runs with. */
export interface Options {
  /** What it can do once that is allowed. */
  readonly primitives: Primitives;
  /** What a person allowed for good, by what the module says of itself. */
  readonly kept: (declaration: Declaration) => ReadonlyArray<Capability>;
  /** Asks a person, and waits for as long as they take. */
  readonly ask: (question: Question) => Effect.Effect<Answer>;
  /** How often it says that it is still there. */
  readonly beat: Duration.Input;
  /** How long it may be silent, also before it says what it is. */
  readonly patience: Duration.Input;
  /** How long a tool may take, without the time that a person is asked. */
  readonly within: Duration.Input;
}

/** A module that said what it is. */
export interface Running {
  readonly declaration: Declaration;
  readonly gate: Gate;
  /** Lets its code go on. Until then it can do nothing but wait. */
  readonly start: Effect.Effect<void>;
  /** What it shows now, then again after every change. */
  readonly panel: Stream.Stream<Panel>;
  /** Tells it what a person did in its panel. */
  readonly use: (used: Used) => Effect.Effect<void>;
  /**
   * Has one of its tools do something. After `late`, or when this is
   * interrupted, its code may go on: stop it with its scope.
   */
  readonly call: (
    tool: string,
    input: unknown,
  ) => Effect.Effect<Schema.Json, NotAnswered | Stopped>;
  /** Waits until its start is over, and its tools can be called. */
  readonly ready: Effect.Effect<void>;
  /** What went wrong in its code while it goes on. */
  readonly troubles: Stream.Stream<string>;
  /** Fails once it stops by itself. */
  readonly stopped: Effect.Effect<never, Stopped>;
}

/** The newest are kept, for a module that does nothing but fail. */
const MostTroubles = 100;

/** What is heard of a module, and what it is told. */
const makeState = Effect.gen(function* () {
  return {
    declared: yield* Deferred.make<{
      readonly declaration: Declaration;
      readonly gate: Gate;
    }>(),
    started: yield* Deferred.make<void>(),
    panel: yield* SubscriptionRef.make<Panel>([]),
    /** Kept until the module listens. */
    used: yield* Queue.unbounded<Used>(),
    troubles: yield* PubSub.sliding<string>(MostTroubles),
    calls: yield* makeCalls,
    /** Counts what it said. */
    heard: yield* SubscriptionRef.make(0),
  };
});
type State = Effect.Success<typeof makeState>;

/** What a module says of itself, and what it shows. */
const ownHandlers = (state: State, { kept, ask, beat }: Options) => ({
  declare: Effect.fnUntraced(function* (declaration: Declaration) {
    const { needs } = declaration;
    const gate = yield* makeGate({
      needs,
      kept: kept(declaration),
      ask: (question) => whileAsking(state.calls, ask(question)),
    });
    // Only the first counts: nobody was shown another.
    yield* Deferred.succeed(state.declared, { declaration, gate });
    yield* Deferred.await(state.started);
    return { beat: Duration.toMillis(beat) };
  }),
  alive: () => SubscriptionRef.update(state.heard, (count) => count + 1),
  trouble: ({ message }: { readonly message: string }) =>
    Effect.asVoid(PubSub.publish(state.troubles, message)),
  show: ({ panel }: { readonly panel: Panel }) =>
    SubscriptionRef.set(state.panel, panel),
  used: () => Stream.fromQueue(state.used),
  ...callHandlers(state.calls),
});

/** What it can get at. All but its own settings goes through the gate. */
const guardedHandlers = (state: State, primitives: Primitives) => {
  const use = <A, E>(capability: Capability, effect: Effect.Effect<A, E>) =>
    Effect.flatMap(Deferred.await(state.declared), ({ gate }) =>
      gate.use(capability, effect),
    );
  return {
    kept: () => primitives.kept,
    keep: ({ kept }: { readonly kept: Kept }) => primitives.keep(kept),
    look: () => use({ _tag: "look" }, primitives.look),
    know: () => use({ _tag: "know" }, primitives.know),
    edit: ({ settings }: { readonly settings: Settings }) =>
      use({ _tag: "edit" }, editOnce(state.calls, primitives.edit(settings))),
    send: (outgoing: Outgoing) =>
      use(
        { _tag: "network", address: outgoing.address },
        primitives.send(outgoing),
      ),
  };
};

/** Answers what comes out of the seal at this port. */
const serve = (port: MessagePort, state: State, options: Options) =>
  RpcServer.layer(ModuleRpcs).pipe(
    Layer.provide(
      ModuleRpcs.toLayer({
        ...ownHandlers(state, options),
        ...guardedHandlers(state, options.primitives),
      }),
    ),
    Layer.provide(RpcServer.layerProtocolWorkerRunner),
    Layer.provide(BrowserWorkerRunner.layerMessagePort(port)),
    Layer.build,
    Effect.mapError(
      ({ message }) => new Stopped({ reason: "unavailable", message }),
    ),
  );

const loadRuntime = Effect.tryPromise({
  try: () => import("virtual:sealed-modules"),
  catch: () =>
    new Stopped({
      reason: "unavailable",
      message: "What runs modules could not be loaded",
    }),
}).pipe(Effect.map(({ default: runtime }) => runtime));

/**
 * Fails once nothing was heard for this long, twice in a row: a computer that
 * wakes up finds the first time over at once.
 */
const silence = (state: State, patience: Duration.Input) =>
  Effect.gen(function* () {
    let before = -1;
    for (let missed = 0; missed < 2;) {
      const now = yield* SubscriptionRef.get(state.heard);
      missed = now === before ? missed + 1 : 0;
      before = now;
      yield* Effect.sleep(patience);
    }
    return yield* new Stopped({
      reason: "silent",
      message: "Nothing was heard of it any more",
    });
  });

/**
 * Starts the code of a module in the seal, and waits until it says what it is.
 * It is gone with the scope.
 */
export const make = Effect.fn("Running.make")(function* (
  source: string,
  options: Options,
) {
  const runtime = yield* loadRuntime;
  const state = yield* makeState;
  const sealed = yield* sealedPort(`${runtime}\n${source}\n${CheckName}();`);
  const { port, broken } = yield* appPort(sealed);
  yield* serve(port, state, options);
  const breaks = Effect.flatMap(broken, (message) =>
    Effect.fail(new Stopped({ reason: "broken", message })),
  );
  const { declaration, gate } = yield* Deferred.await(state.declared).pipe(
    Effect.raceFirst(breaks),
    Effect.raceFirst(silence(state, options.patience)),
  );
  const stopped = Deferred.await(state.started).pipe(
    Effect.andThen(silence(state, options.patience)),
    Effect.raceFirst(breaks),
  );
  const call = callIn(state.calls, declaration, options.within);
  const running: Running = {
    declaration,
    gate,
    start: Effect.asVoid(Deferred.succeed(state.started, undefined)),
    panel: SubscriptionRef.changes(state.panel),
    use: (used) => Effect.asVoid(Queue.offer(state.used, used)),
    troubles: Stream.fromPubSub(state.troubles),
    call: (tool, input) => Effect.raceFirst(call(tool, input), stopped),
    ready: Deferred.await(state.calls.ready),
    stopped,
  };
  return running;
});
