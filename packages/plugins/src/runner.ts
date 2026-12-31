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
import { compareIds } from "./internal/compare-ids";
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
export type State =
  /** These services are not there. It starts by itself once they are. */
  | { readonly _tag: "Waiting"; readonly missing: ReadonlyArray<string> }
  /** Another plugin, or the app itself (`core`), provides the same service. */
  | { readonly _tag: "Blocked"; readonly service: string; readonly by: string }
  | { readonly _tag: "Starting" }
  | { readonly _tag: "Running" }
  /** What it had added is gone. It stays so until it is started again. */
  | { readonly _tag: "Failed"; readonly cause: Cause.Cause<unknown> };

export type States = ReadonlyMap<string, State>;

export interface Runner {
  /** Those that are switched on, by id. */
  readonly states: Effect.Effect<States>;
  /** The states now, then again after every change. */
  readonly changes: Stream.Stream<States>;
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
  readonly settled: Effect.Effect<States>;
}

/** One start of a plugin, up to its stop. */
interface Run {
  readonly plugin: Plugin;
  readonly scope: Scope.Closeable;
  /** The runs that its services come from. */
  readonly uses: ReadonlySet<Run>;
  state: State;
  services: Context.Context<never>;
  fiber?: Fiber.Fiber<void> | undefined;
}

const CORE = "core";

type Plugins = ReadonlyMap<string, Plugin>;

/**
 * A service comes from one plugin: the one whose id comes first, even while it
 * can't start. So who provides it never depends on the order either.
 */
function claimServices(core: Context.Context<any>, wanted: Plugins) {
  const owners = new Map<string, string>();
  const blocked = new Map<string, State>();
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

/** The runs that a plugin's services come from, and what is not there yet. */
function providersOf(
  plugin: Plugin,
  core: Context.Context<any>,
  owners: ReadonlyMap<string, string>,
  runs: ReadonlyMap<string, Run>,
) {
  const providers = new Map<string, Run>();
  const missing: Array<string> = [];
  for (const { key } of plugin.needs) {
    if (core.mapUnsafe.has(key)) continue;
    const owner = owners.get(key);
    const provider = owner === undefined ? undefined : runs.get(owner);
    if (provider?.state._tag === "Running") providers.set(key, provider);
    else missing.push(key);
  }
  return { providers, missing };
}

/** What a plugin is started with: the services that it needs, and its scope. */
function contextOf(
  { id, needs }: Plugin,
  core: Context.Context<any>,
  providers: ReadonlyMap<string, Run>,
  scope: Scope.Closeable,
) {
  const services = needs.map(({ key }): [string, unknown] => [
    key,
    (providers.get(key)?.services ?? core).mapUnsafe.get(key),
  ]);
  return Context.makeUnsafe<any>(new Map(services)).pipe(
    Context.add(Scope.Scope, scope),
    Context.add(CurrentPlugin, { id }),
  );
}

/** Keeps how a start ended. A start that failed leaves nothing behind. */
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

/** The plugins that were started and not stopped yet. */
function startedWith(
  core: Context.Context<any>,
  change: (what: Effect.Effect<void>) => Effect.Effect<void>,
) {
  const runs = new Map<string, Run>();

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

  const start = Effect.fnUntraced(function* (
    plugin: Plugin,
    providers: ReadonlyMap<string, Run>,
  ) {
    const scope = yield* Scope.make();
    const run: Run = {
      plugin,
      scope,
      uses: new Set(providers.values()),
      state: { _tag: "Starting" },
      services: Context.empty(),
    };
    runs.set(plugin.id, run);
    run.fiber = yield* plugin.start.pipe(
      Effect.provideContext(contextOf(plugin, core, providers, scope)),
      Effect.flatMap((returned) => checkProvided(plugin, returned)),
      Effect.exit,
      Effect.flatMap((exit) => change(finish(run, exit))),
      Effect.interruptible,
      Effect.forkDetach,
    );
  });

  return { runs, start, stop };
}

/** Brings what runs in line with what is wanted, and gives the states. */
const reconcileWith = (
  core: Context.Context<any>,
  { runs, start, stop }: ReturnType<typeof startedWith>,
) =>
  Effect.fnUntraced(function* (wanted: Plugins) {
    const { owners, blocked } = claimServices(core, wanted);
    for (const run of [...runs.values()]) {
      const { id } = run.plugin;
      if (wanted.get(id) !== run.plugin || blocked.has(id)) yield* stop(run);
    }

    const next = new Map<string, State>();
    for (const plugin of wanted.values()) {
      const { id } = plugin;
      const { providers, missing } = providersOf(plugin, core, owners, runs);
      const isBlocked = blocked.get(id);
      if (!isBlocked && missing.length === 0 && !runs.has(id))
        yield* start(plugin, providers);
      next.set(
        id,
        isBlocked ?? runs.get(id)?.state ?? { _tag: "Waiting", missing },
      );
    }
    return next;
  });

/** The states, as whoever uses the runner reads them. */
const readable = (
  states: SubscriptionRef.SubscriptionRef<States>,
): Pick<Runner, "states" | "changes" | "settled"> => ({
  states: SubscriptionRef.get(states),
  changes: SubscriptionRef.changes(states),
  settled: SubscriptionRef.changes(states).pipe(
    Stream.filter((all) =>
      [...all.values()].every((state) => state._tag !== "Starting"),
    ),
    Stream.runHead,
    Effect.flatMap(Effect.fromOption),
    Effect.orDie,
  ),
});

const byId = (plugins: Iterable<Plugin>) =>
  Array.from(plugins, (plugin) => [plugin.id, plugin] as const);

type Want = (
  update: (before: Plugins) => Iterable<readonly [string, Plugin]>,
) => Effect.Effect<void>;

/** The ways to say which plugins are switched on. */
const switchesOf = (
  want: Want,
): Pick<Runner, "set" | "switchOn" | "switchOff"> => ({
  set: (plugins) => want(() => byId(plugins)),
  switchOn: (...plugins) => want((before) => [...before, ...byId(plugins)]),
  switchOff: (...ids) =>
    want((before) => [...before].filter(([id]) => !ids.includes(id))),
});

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
export const make = Effect.fnUntraced(function* (
  core: Context.Context<any> = Context.makeUnsafe<any>(new Map()),
) {
  const states = yield* SubscriptionRef.make<States>(new Map());
  // One change at a time. A plugin starts outside of it, so that a slow one
  // holds up nobody.
  const lock = yield* Semaphore.make(1);
  let wanted: Plugins = new Map();
  let isClosed = false;

  const started = startedWith(core, change);
  const reconcile = reconcileWith(core, started);

  /** Waiting for its turn can be interrupted, but not a change halfway. */
  function change(what: Effect.Effect<void>): Effect.Effect<void> {
    return what.pipe(
      Effect.andThen(Effect.suspend(() => reconcile(wanted))),
      Effect.flatMap((next) => SubscriptionRef.set(states, next)),
      Effect.uninterruptible,
      lock.withPermits(1),
    );
  }

  const want: Want = (update) =>
    change(
      Effect.sync(() => {
        if (!isClosed) wanted = new Map(update(wanted));
      }),
    );

  yield* Effect.addFinalizer(() =>
    change(
      Effect.sync(() => {
        isClosed = true;
        wanted = new Map();
      }),
    ),
  );

  const runner: Runner = {
    ...readable(states),
    ...switchesOf(want),
    restart: (id) =>
      change(
        Effect.suspend(() => {
          const run = started.runs.get(id);
          return run ? started.stop(run) : Effect.void;
        }),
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
