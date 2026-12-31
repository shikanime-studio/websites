import type { Writable } from "effect/reactivity/Atom";
import { Effect } from "effect";
import { keepAlive, withLabel } from "effect/reactivity/Atom";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { make } from "./machine";

type Counter = Writable<number, string>;

/** Any machine there is: what it does is as good as made up. */
const machine = fc.record({
  initial: fc.integer(),
  next: fc.func<[number, string], number>(fc.integer()),
});
const events = fc.array(fc.string());

/** What an app makes of an atom, each of which is a copy of it. */
const copied = fc.constantFrom<(atom: Counter) => Counter>(
  (atom) => atom,
  keepAlive,
  withLabel("counter"),
);

it("is always where its events lead from the start", async () => {
  await fc.assert(
    fc.property(machine, events, copied, ({ initial, next }, events, copy) => {
      const atom = copy(make<number, string>({ initial, next }));
      const registry = AtomRegistry.make();
      registry.mount(atom);
      events.forEach((event) => registry.set(atom, event));
      expect(registry.get(atom)).toBe(
        events.reduce((state, event) => next(state, event), initial),
      );
    }),
  );
});

it("stays there while no page shows it, when it is kept", async () => {
  await fc.assert(
    fc.asyncProperty(machine, fc.string(), async ({ initial, next }, event) => {
      const atom = keepAlive(make<number, string>({ initial, next }));
      const registry = AtomRegistry.make();
      const leave = registry.mount(atom);
      registry.set(atom, event);
      leave();
      await Effect.runPromise(Effect.sleep(1));
      expect(registry.get(atom)).toBe(next(initial, event));
    }),
  );
});
