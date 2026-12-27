/* eslint-disable unicorn/throw-new-error -- these declare classes, nothing is thrown */
import type { Cause } from "effect";
import type { AnyService, Plugin } from "./plugin";
import {
  Context,
  Effect,
  Exit,
  Fiber,
  Schema,
  Scope,
  Semaphore,
  Stream,
  SubscriptionRef,
} from "effect";
import { compareIds } from "./open-list";
import { CurrentPlugin } from "./plugin";

/** A plugin started, but did not return a service that it says it provides. */
export class NotProvided extends Schema.TaggedError<NotProvided>()(
  "NotProvided",
  {
    plugin: Schema.String,
    services: Schema.Array(Schema.String),
  },
) {}

/** What a plugin that is switched on is doing. */
export type PluginState =
  /** These services are not there. It starts by itself once they are. */
  | { readonly _tag: "Waiting"; readonly missing: ReadonlyArray<string> }
  /** Another plugin, or the app itself (`core`), provides the same service. */
  | { readonly _tag: "Blocked"; readonly service: string; readonly by: string }
  | { readonly _tag: "Starting" }
  | { readonly _tag: "Running" }
  /** What it had added is gone. It stays so until it is started again. */
  | { readonly _tag: "Failed"; readonly cause: Cause.Cause<unknown> };

export type PluginStates = ReadonlyMap<string, PluginState>;

export interface Runner {
  /** Those that are switched on, by id. */
  readonly states: Effect.Effect<PluginStates>;
  /** The states now, then again after every change. */
  readonly changes: Stream.Stream<PluginStates>;
  /**
   * Switches on exactly these. Those that already were, and are the same
   * object, go on undisturbed. It returns before they have started.
   */
  readonly set: (plugins: Iterable<Plugin>) => Effect.Effect<void>;
  /** Switches these on too. One with a known id takes the place of the old one. */
  readonly switchOn: (...plugins: ReadonlyArray<Plugin>) => Effect.Effect<void>;
  /** Returns once they, and all that depend on them, have stopped. */
  readonly switchOff: (...ids: ReadonlyArray<string>) => Effect.Effect<void>;
  /** Stops a plugin and those that depend on it, and starts them again. */
  readonly restart: (id: string) => Effect.Effect<void>;
  /** Waits until none is starting. A plugin whose start never ends holds it up. */
  readonly settled: Effect.Effect<PluginStates>;
}

/** One start of a plugin, up to its stop. */
interface Run {
  readonly plugin: Plugin;
  readonly scope: Scope.Closeable;
  /** The runs that its services come from. */
  readonly uses: ReadonlySet<Run>;
  state: PluginState;
  services: Context.Context<never>;
  fiber?: Fiber.Fiber<void> | undefined;
}

const CORE = "core";

/**
 * Starts and stops plugins as they are switched on and off:
 *
 * - One runs only while everything it needs is there.
 * - Those that depend on it stop before it does.
 * - Starting and then stopping it leaves nothing behind, and neither does a
 *   start that fails.
 * - What runs in the end depends on which are switched on, not on the order.
 *
 * `core` holds the services of the app itself, which no plugin can replace.
 * All plugins stop when the scope closes.
 */
export const makeRunner = Effect.fnUntraced(function* (
  core: Context.Context<any> = Context.empty() as Context.Context<any>,
) {
  const states = yield* SubscriptionRef.make<PluginStates>(new Map());
  // One change at a time. A plugin starts outside of it, so that a slow one
  // holds up nobody.
  const lock = yield* Semaphore.make(1);
  const runs = new Map<string, Run>();
  let wanted: ReadonlyMap<string, Plugin> = new Map();
  let isClosed = false;

  /**
   * A service comes from one plugin: the one whose id comes first, even while
   * it can't start. So who provides it never depends on the order either.
   */
  function claim() {
    const owners = new Map<string, string>();
    const blocked = new Map<string, PluginState>();
    for (const key of core.mapUnsafe.keys()) owners.set(key, CORE);
    for (const plugin of [...wanted.values()].sort((a, b) =>
      compareIds(a.id, b.id),
    )) {
      const taken = plugin.provides.find((service) => owners.has(service.key));
      if (taken) {
        blocked.set(plugin.id, {
          _tag: "Blocked",
          service: taken.key,
          by: owners.get(taken.key)!,
        });
        continue;
      }
      for (const service of plugin.provides) owners.set(service.key, plugin.id);
    }
    return { owners, blocked };
  }

  const stop = (run: Run): Effect.Effect<void> =>
    Effect.gen(function* () {
      if (runs.get(run.plugin.id) !== run) return;
      for (const other of [...runs.values()]) {
        if (other.uses.has(run)) yield* stop(other);
      }
      runs.delete(run.plugin.id);
      if (run.fiber) yield* Fiber.interrupt(run.fiber);
      yield* release(run, Exit.void);
    });

  const finish = Effect.fnUntraced(function* (
    run: Run,
    exit: Exit.Exit<Context.Context<never>, unknown>,
  ) {
    // It has not been stopped: that would have ended this fiber before its turn.
    // From here on, stopping it only means closing its scope.
    run.fiber = undefined;
    if (Exit.isSuccess(exit)) {
      run.services = exit.value;
      run.state = { _tag: "Running" };
    } else {
      run.state = { _tag: "Failed", cause: exit.cause };
      yield* release(run, exit);
    }
  });

  const start = Effect.fnUntraced(function* (
    plugin: Plugin,
    providers: ReadonlyMap<string, Run>,
  ) {
    const scope = yield* Scope.make();
    const services = new Map<string, unknown>();
    for (const { key } of plugin.needs)
      services.set(
        key,
        (providers.get(key)?.services ?? core).mapUnsafe.get(key),
      );
    const context = Context.makeUnsafe<any>(services).pipe(
      Context.add(Scope.Scope, scope),
      Context.add(CurrentPlugin, { id: plugin.id }),
    );
    const run: Run = {
      plugin,
      scope,
      uses: new Set(providers.values()),
      state: { _tag: "Starting" },
      services: Context.empty(),
    };
    runs.set(plugin.id, run);
    run.fiber = yield* (plugin.start as Effect.Effect<unknown, unknown>).pipe(
      Effect.provideContext(context),
      Effect.flatMap((returned) => checkProvided(plugin, returned)),
      Effect.exit,
      Effect.flatMap((exit) => change(finish(run, exit))),
      Effect.interruptible,
      Effect.forkDetach,
    );
  });

  /** Brings what runs in line with what is wanted, and tells the others. */
  const reconcile = Effect.gen(function* () {
    const { owners, blocked } = claim();
    for (const run of [...runs.values()]) {
      if (
        wanted.get(run.plugin.id) !== run.plugin ||
        blocked.has(run.plugin.id)
      )
        yield* stop(run);
    }

    const next = new Map<string, PluginState>();
    for (const plugin of wanted.values()) {
      const providers = new Map<string, Run>();
      const missing: Array<string> = [];
      for (const { key } of plugin.needs) {
        const owner = owners.get(key);
        const provider = owner === undefined ? undefined : runs.get(owner);
        if (core.mapUnsafe.has(key)) continue;
        if (provider?.state._tag === "Running") providers.set(key, provider);
        else missing.push(key);
      }
      const isBlocked = blocked.get(plugin.id);
      if (!isBlocked && missing.length === 0 && !runs.has(plugin.id))
        yield* start(plugin, providers);
      next.set(
        plugin.id,
        isBlocked ?? runs.get(plugin.id)?.state ?? { _tag: "Waiting", missing },
      );
    }
    yield* SubscriptionRef.set(states, next);
  });

  /** Waiting for its turn can be interrupted, but not a change halfway. */
  function change(what: Effect.Effect<void>): Effect.Effect<void> {
    return lock.withPermits(1)(
      Effect.uninterruptible(Effect.andThen(what, reconcile)),
    );
  }

  function want(
    update: (
      before: ReadonlyMap<string, Plugin>,
    ) => Iterable<readonly [string, Plugin]>,
  ) {
    return change(
      Effect.sync(() => {
        if (!isClosed) wanted = new Map(update(wanted));
      }),
    );
  }

  yield* Effect.addFinalizer(() =>
    change(
      Effect.sync(() => {
        isClosed = true;
        wanted = new Map();
      }),
    ),
  );

  const runner: Runner = {
    states: SubscriptionRef.get(states),
    changes: SubscriptionRef.changes(states),
    set: (plugins) =>
      want(() => Array.from(plugins, (plugin) => [plugin.id, plugin] as const)),
    switchOn: (...plugins) =>
      want((before) => [
        ...before,
        ...plugins.map((plugin) => [plugin.id, plugin] as const),
      ]),
    switchOff: (...ids) =>
      want((before) => [...before].filter(([id]) => !ids.includes(id))),
    restart: (id) =>
      change(
        Effect.suspend(() => {
          const run = runs.get(id);
          return run ? stop(run) : Effect.void;
        }),
      ),
    settled: SubscriptionRef.changes(states).pipe(
      Stream.filter((all) =>
        [...all.values()].every((state) => state._tag !== "Starting"),
      ),
      Stream.runHead,
      Effect.flatMap(Effect.fromOption),
      Effect.orDie,
    ),
  };
  return runner;
});

/** Undoes what a run did. A clean-up that breaks must not keep others running. */
function release(
  run: Run,
  exit: Exit.Exit<unknown, unknown>,
): Effect.Effect<void> {
  return Scope.close(run.scope, exit).pipe(
    Effect.catchCause((cause) =>
      Effect.logError(`The plugin ${run.plugin.id} did not clean up`, cause),
    ),
  );
}

function checkProvided(
  plugin: Plugin,
  returned: unknown,
): Effect.Effect<Context.Context<never>, NotProvided> {
  const services = Context.isContext(returned) ? returned : Context.empty();
  const missing = plugin.provides
    .map((service: AnyService) => service.key)
    .filter((key) => !services.mapUnsafe.has(key));
  return missing.length > 0
    ? Effect.fail(new NotProvided({ plugin: plugin.id, services: missing }))
    : Effect.succeed(services);
}
