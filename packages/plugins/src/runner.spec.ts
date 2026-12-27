import type { AnyService, Plugin } from "./plugin";
import type { PluginState, Runner } from "./runner";
import { Cause, Context, Effect, Exit, Latch, Option, Scope } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { makeOpenList } from "./open-list";
import { CurrentPlugin, definePlugin } from "./plugin";
import { makeRunner, NotProvided } from "./runner";

/** A service that says which run of which plugin it comes from. */
interface Source {
  readonly plugin: string;
  readonly isLive: () => boolean;
}

const names = ["s0", "s1", "s2", "s3", "s4"];
const services = new Map(
  names.map((name) => [name, Context.Service<any, Source>(name)]),
);
const CORE_SERVICE = "s4";

interface Spec {
  readonly id: string;
  readonly needs: ReadonlyArray<string>;
  readonly provides: ReadonlyArray<string>;
  readonly entries: ReadonlyArray<string>;
  readonly ends: "well" | "fails" | "dies" | "forgets";
  /** How many turns it gives others while it starts and stops. */
  readonly turns: number;
}

type Command =
  | { readonly do: "on" | "off" | "set"; readonly ids: ReadonlyArray<string> }
  | { readonly do: "restart"; readonly id: string }
  | { readonly do: "wait"; readonly turns: number };

const ids = ["a", "b", "c", "d", "e", "f", "g"];

const specs = fc.tuple(
  ...ids.map((id) =>
    fc.record<Spec>({
      id: fc.constant(id),
      needs: fc.subarray(names, { maxLength: 2 }),
      provides: fc.subarray(names, { maxLength: 2 }),
      entries: fc.subarray(["x", "y", "z"]),
      ends: fc.oneof(
        { weight: 6, arbitrary: fc.constant("well" as const) },
        {
          weight: 1,
          arbitrary: fc.constantFrom(
            "fails" as const,
            "dies" as const,
            "forgets" as const,
          ),
        },
      ),
      turns: fc.nat({ max: 3 }),
    }),
  ),
);

const command: fc.Arbitrary<Command> = fc.oneof(
  {
    weight: 3,
    arbitrary: fc.record({
      do: fc.constant("on" as const),
      ids: fc.subarray(ids),
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      do: fc.constant("off" as const),
      ids: fc.subarray(ids),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      do: fc.constant("set" as const),
      ids: fc.subarray(ids),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      do: fc.constant("restart" as const),
      id: fc.constantFrom(...ids),
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      do: fc.constant("wait" as const),
      turns: fc.nat({ max: 8 }),
    }),
  },
);

function yields(turns: number) {
  return Effect.repeat(Effect.yieldNow, { times: turns });
}

/** The same rules, worked out from nothing but which plugins are switched on. */
function expected(on: ReadonlyArray<Spec>) {
  const states = new Map<string, unknown>();
  const owners = new Map([[CORE_SERVICE, "core"]]);
  const sorted = [...on].sort((a, b) => (a.id < b.id ? -1 : 1));
  const free: Array<Spec> = [];
  for (const spec of sorted) {
    const taken = spec.provides.find((name) => owners.has(name));
    if (taken) {
      states.set(spec.id, {
        _tag: "Blocked",
        service: taken,
        by: owners.get(taken),
      });
      continue;
    }
    spec.provides.forEach((name) => owners.set(name, spec.id));
    free.push(spec);
  }
  const there = new Set([CORE_SERVICE]);
  for (let isDone = false; !isDone;) {
    isDone = true;
    for (const spec of free) {
      if (states.has(spec.id) || !spec.needs.every((name) => there.has(name)))
        continue;
      isDone = false;
      // One that provides nothing has nothing to forget.
      const isWell =
        spec.ends === "well" ||
        (spec.ends === "forgets" && spec.provides.length === 0);
      states.set(spec.id, { _tag: isWell ? "Running" : "Failed" });
      if (isWell) spec.provides.forEach((name) => there.add(name));
    }
  }
  for (const spec of free) {
    if (!states.has(spec.id))
      states.set(spec.id, {
        _tag: "Waiting",
        missing: spec.needs.filter((name) => !there.has(name)),
      });
  }
  const entries = ["x", "y", "z"].flatMap((id) => {
    const by = free.find(
      (spec) =>
        spec.entries.includes(id) &&
        (states.get(spec.id) as PluginState)._tag === "Running",
    );
    return by ? [{ id, by: by.id }] : [];
  });
  return { states, entries };
}

function withoutCause(states: ReadonlyMap<string, PluginState>) {
  return new Map(
    Array.from(states, ([id, state]) => [
      id,
      state._tag === "Failed" ? { _tag: "Failed" } : state,
    ]),
  );
}

/** Plugins that check, whenever they start or stop, that they may. */
const makeWorld = Effect.fnUntraced(function* (all: ReadonlyArray<Spec>) {
  const list = yield* makeOpenList<{
    readonly id: string;
    readonly by: string;
  }>();
  const live = new Set<{
    readonly id: string;
    readonly uses: ReadonlyArray<Source>;
  }>();
  const broken: Array<string> = [];

  function build(spec: Spec): Plugin {
    return {
      id: spec.id,
      needs: spec.needs.map((name) => services.get(name)!),
      provides: spec.provides.map((name) => services.get(name)!),
      start: Effect.gen(function* () {
        const uses: Array<Source> = [];
        for (const name of spec.needs) uses.push(yield* services.get(name)!);
        const run = { id: spec.id, uses };
        const source: Source = { plugin: spec.id, isLive: () => live.has(run) };
        const check = (when: string) =>
          Effect.sync(() => {
            for (const used of uses) {
              if (!used.isLive())
                broken.push(`${spec.id} ${when} without ${used.plugin}`);
            }
          });
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            if ([...live].some((other) => other.id === spec.id))
              broken.push(`${spec.id} runs twice`);
            live.add(run);
          }),
          () => Effect.sync(() => live.delete(run)),
        );
        yield* Effect.addFinalizer(() =>
          check("stops").pipe(
            Effect.andThen(yields(spec.turns)),
            Effect.andThen(check("is stopping")),
          ),
        );
        yield* check("starts");
        for (const id of spec.entries) {
          yield* list.add({ id, by: spec.id });
          yield* yields(spec.turns);
        }
        yield* check("has started");
        if (spec.ends === "fails") return yield* Effect.fail("no luck");
        if (spec.ends === "dies") return yield* Effect.die("a bug");
        let provided = Context.empty() as Context.Context<any>;
        if (spec.ends === "well") {
          for (const name of spec.provides)
            provided = Context.add(provided, services.get(name)!, source);
        }
        return provided;
      }),
    };
  }

  const core = Context.make(services.get(CORE_SERVICE)!, {
    plugin: "core",
    isLive: () => true,
  });
  return {
    list,
    live,
    broken,
    core,
    plugins: new Map(all.map((spec) => [spec.id, build(spec)])),
  };
});

const follow = Effect.fnUntraced(function* (
  runner: Runner,
  plugins: ReadonlyMap<string, Plugin>,
  commands: ReadonlyArray<Command>,
) {
  const on = new Set<string>();
  for (const next of commands) {
    switch (next.do) {
      case "on":
        next.ids.forEach((id) => on.add(id));
        yield* runner.switchOn(...next.ids.map((id) => plugins.get(id)!));
        break;
      case "off":
        next.ids.forEach((id) => on.delete(id));
        yield* runner.switchOff(...next.ids);
        break;
      case "set":
        on.clear();
        next.ids.forEach((id) => on.add(id));
        yield* runner.set(next.ids.map((id) => plugins.get(id)!));
        break;
      case "restart":
        yield* runner.restart(next.id);
        break;
      case "wait":
        yield* yields(next.turns);
    }
  }
  return on;
});

describe("the runner's laws", () => {
  it("ends the same whatever the order, needs what it needs, and leaves nothing", () =>
    fc.assert(
      fc.asyncProperty(
        specs,
        fc.array(command, { maxLength: 12 }),
        async (all, commands) => {
          await Effect.runPromise(
            Effect.gen(function* () {
              const world = yield* makeWorld(all);
              const scope = yield* Scope.make();
              const runner = yield* makeRunner(world.core).pipe(
                Scope.provide(scope),
              );
              const on = yield* follow(runner, world.plugins, commands);

              // The model knows which are on, and nothing of how it came to that.
              const { states, entries } = expected(
                all.filter((spec) => on.has(spec.id)),
              );
              expect(withoutCause(yield* runner.settled)).toEqual(states);
              expect(yield* world.list.entries).toEqual(entries);
              expect(Array.from(world.live, (run) => run.id).sort()).toEqual(
                [...states]
                  .filter(
                    ([, state]) => (state as PluginState)._tag === "Running",
                  )
                  .map(([id]) => id)
                  .sort(),
              );

              yield* Scope.close(scope, Exit.void);
              expect(yield* runner.states).toEqual(new Map());
              expect(yield* world.list.entries).toEqual([]);
              expect(world.live.size).toBe(0);
              expect(world.broken).toEqual([]);

              // Nothing starts any more once it is closed.
              yield* runner.switchOn(...world.plugins.values());
              expect(yield* runner.settled).toEqual(new Map());
            }),
          );
        },
      ),
      { numRuns: 1000 },
    ));

  it("leaves the others alone when one that nobody needs goes off and on", () =>
    fc.assert(
      fc.asyncProperty(specs, fc.constantFrom(...ids), async (all, id) => {
        const spec = all.find((other) => other.id === id)!;
        fc.pre(spec.provides.length === 0);
        await Effect.runPromise(
          Effect.scoped(
            Effect.gen(function* () {
              const world = yield* makeWorld(all);
              const runner = yield* makeRunner(world.core);
              yield* runner.set(world.plugins.values());
              const before = yield* runner.settled;
              const others = [...world.live].filter((run) => run.id !== id);
              yield* runner.switchOff(id);
              expect([...world.live]).toEqual(others);
              yield* runner.switchOn(world.plugins.get(id)!);
              expect(withoutCause(yield* runner.settled)).toEqual(
                withoutCause(before),
              );
              expect(others.every((run) => world.live.has(run))).toBe(true);
            }),
          ),
        );
      }),
    ));
});

class Drive extends Context.Service<Drive, { readonly name: string }>()(
  "test/Drive",
) {}

function drive(id: string, name = id) {
  return definePlugin({
    id,
    provides: [Drive],
    start: Effect.succeed(Context.make(Drive, { name })),
  });
}

function run<A>(
  test: (runner: Runner) => Effect.Effect<A, unknown, Scope.Scope>,
) {
  return Effect.runPromise(Effect.scoped(Effect.flatMap(makeRunner(), test)));
}

describe("a runner", () => {
  it("says what a plugin waits for, and starts it once that is there", () =>
    run((runner) =>
      Effect.gen(function* () {
        const seen: Array<string> = [];
        const sync = definePlugin({
          id: "sync",
          needs: [Drive],
          start: Effect.map(Drive, ({ name }) => seen.push(name)),
        });
        yield* runner.switchOn(sync);
        expect((yield* runner.states).get("sync")).toEqual({
          _tag: "Waiting",
          missing: ["test/Drive"],
        });
        yield* runner.switchOn(drive("transfert"));
        yield* runner.settled;
        expect(seen).toEqual(["transfert"]);
        // The same plugin with other code, as when an editor saves it.
        yield* runner.switchOn(drive("transfert", "newer"));
        yield* runner.settled;
        expect(seen).toEqual(["transfert", "newer"]);
      }),
    ));

  it("goes on while a plugin never finishes starting, and can stop it", () =>
    run((runner) =>
      Effect.gen(function* () {
        let isStopped = false;
        const stuck = definePlugin({
          id: "stuck",
          start: Effect.onInterrupt(Effect.never, () =>
            Effect.sync(() => {
              isStopped = true;
            }),
          ),
        });
        const isReady = yield* Latch.make();
        yield* runner.switchOn(
          stuck,
          definePlugin({ id: "quick", start: isReady.open }),
        );
        yield* isReady.await;
        yield* yields(5);
        const states = yield* runner.states;
        expect([states.get("stuck")?._tag, states.get("quick")?._tag]).toEqual([
          "Starting",
          "Running",
        ]);
        yield* runner.switchOff("stuck");
        expect(isStopped).toBe(true);
        expect([...(yield* runner.settled).keys()]).toEqual(["quick"]);
      }),
    ));

  it("keeps the reason of a failure, and tries again when asked", () =>
    run((runner) =>
      Effect.gen(function* () {
        let tries = 0;
        const flaky = definePlugin({
          id: "flaky",
          start: Effect.suspend(() =>
            ++tries === 1 ? Effect.fail("offline") : Effect.void,
          ),
        });
        yield* runner.switchOn(flaky);
        expect((yield* runner.settled).get("flaky")).toEqual({
          _tag: "Failed",
          cause: Cause.fail("offline"),
        });
        yield* runner.restart("flaky");
        expect((yield* runner.settled).get("flaky")).toEqual({
          _tag: "Running",
        });
      }),
    ));

  it("names the services that a plugin promised and did not give", () =>
    run((runner) =>
      Effect.gen(function* () {
        const provides: ReadonlyArray<AnyService> = [Drive];
        yield* runner.switchOn({
          id: "empty",
          needs: [],
          provides,
          start: Effect.void,
        });
        const state = (yield* runner.settled).get("empty");
        expect(
          state?._tag === "Failed" &&
            Option.getOrNull(Cause.findErrorOption(state.cause)),
        ).toEqual(
          new NotProvided({ plugin: "empty", services: ["test/Drive"] }),
        );
      }),
    ));

  it("goes on after a clean-up that breaks", () =>
    run((runner) =>
      Effect.gen(function* () {
        let isTidied = false;
        yield* runner.switchOn(
          definePlugin({
            id: "messy",
            start: Effect.gen(function* () {
              yield* Effect.addFinalizer(() =>
                Effect.sync(() => {
                  isTidied = true;
                }),
              );
              yield* Effect.addFinalizer(() => Effect.die("a bug"));
            }),
          }),
        );
        yield* runner.settled;
        yield* runner.switchOff("messy");
        expect(isTidied).toBe(true);
        yield* runner.switchOn(drive("transfert"));
        expect((yield* runner.settled).get("transfert")).toEqual({
          _tag: "Running",
        });
      }),
    ));

  it("tells a plugin its own id", () =>
    run((runner) =>
      Effect.gen(function* () {
        let id = "";
        yield* runner.switchOn(
          definePlugin({
            id: "me",
            start: Effect.map(CurrentPlugin, (current) => {
              id = current.id;
            }),
          }),
        );
        yield* runner.settled;
        expect(id).toBe("me");
      }),
    ));
});
