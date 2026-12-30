import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as Troubles from "./troubles";

const name = fc.constantFrom("a", "b", "c", "d");
const trouble = fc.record({ id: name, what: fc.string() });
const steps = fc.array(
  fc.oneof(
    fc.record({ _tag: fc.constant("tell" as const), key: name, trouble }),
    fc.record({ _tag: fc.constant("takeBack" as const), key: name }),
  ),
);

type Step = typeof steps extends fc.Arbitrary<infer S> ? S : never;

const after = (given: Step) =>
  given.reduce(
    (all, step) =>
      step._tag === "tell"
        ? Troubles.tell(all, step.key, step.trouble)
        : Troubles.takeBack(all, step.key),
    Troubles.none,
  );

describe("what is wrong", () => {
  it("is listed once, for as long as one place tells of it", async () => {
    await fc.assert(
      fc.property(steps, (given) => {
        const all = after(given);
        const ids = Troubles.listed(all).map(({ id }) => id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(new Set(ids)).toEqual(
          new Set(Array.from(all.values(), ({ id }) => id)),
        );
      }),
    );
  });

  it("is forgotten once taken back, and nothing else is", async () => {
    await fc.assert(
      fc.property(steps, name, (given, key) => {
        const before = after(given);
        const left = Troubles.takeBack(before, key);
        expect([...left]).toEqual(
          [...before].filter(([other]) => other !== key),
        );
      }),
    );
  });

  it("is told anew without losing its place", async () => {
    await fc.assert(
      fc.property(steps, name, trouble, (given, key, next) => {
        const before = after(given);
        fc.pre(before.has(key));
        const told = Troubles.tell(before, key, next);
        expect([...told.keys()]).toEqual([...before.keys()]);
        expect(told.get(key)).toBe(next);
      }),
    );
  });
});
