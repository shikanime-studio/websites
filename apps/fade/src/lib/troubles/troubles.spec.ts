import type { Trouble } from "./troubles";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Workspaces } from "../workspace/workspaces";
import * as Troubles from "./troubles";

const name = fc.constantFrom("a", "b", "c", "d");
const spot = fc.constantFrom<Trouble["spot"][]>(
  ...(["photos", "edits", "effects", "export"] as const),
);
const trouble = fc.record({
  id: name,
  label: fc.string(),
  spot,
  what: fc.string(),
});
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
  it("is told in at least one tile of a computer, and one of a phone", async () => {
    await fc.assert(
      fc.property(name, trouble, (key, one) => {
        const all = Troubles.tell(Troubles.none, key, one);
        const tells = (tile: string) =>
          Troubles.troublesIn(all, tile).includes(one);
        expect(["preview", "tools", "export"].some(tells)).toBe(true);
        expect(["preview", ...Workspaces].some(tells)).toBe(true);
        expect(tells("steps")).toBe(false);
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

  it("is all in the text for who can't see the sign", async () => {
    await fc.assert(
      fc.property(fc.array(trouble), (told) => {
        const text = Troubles.inOneText(told);
        for (const { what } of told) expect(text).toContain(what);
      }),
    );
  });
});
