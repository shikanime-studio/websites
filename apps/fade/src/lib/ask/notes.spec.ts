import { Effect, Exit } from "effect";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { notesAtom, notesIn } from "./notes";

const limits = { mostNotes: 4, longestNote: 20 };
const text = fc.stringMatching(/^[a-c]{1,24}$/);

const stored = new Map<string, string>();

beforeEach(() => {
  vi.stubGlobal("localStorage", {
    getItem: (name: string) => stored.get(name) ?? null,
    setItem: (name: string, kept: string) => stored.set(name, kept),
    removeItem: (name: string) => stored.delete(name),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("what the assistant notes", () => {
  it("is there once, within its limits, and after the page is loaded again", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(text, { maxLength: 8 }), async (all) => {
        stored.clear();
        const registry = AtomRegistry.make();
        const store = notesIn(registry, limits);
        const expected: string[] = [];
        for (const one of all) {
          const exit = await Effect.runPromiseExit(store.add(one));
          const isIn = expected.includes(one);
          const fits =
            one.length <= limits.longestNote &&
            expected.length < limits.mostNotes;
          expect(Exit.isSuccess(exit)).toBe(isIn || fits);
          if (!isIn && fits) expected.push(one);
        }
        const again = AtomRegistry.make().get(notesAtom);
        expect(again.map((note) => note.text)).toEqual(expected);
        expect(new Set(again.map(({ id }) => id)).size).toBe(again.length);
      }),
    );
  });

  it("never gives a new note the id of another", async () => {
    await fc.assert(
      fc.asyncProperty(fc.nat({ max: 2 }), async (gone) => {
        stored.clear();
        const registry = AtomRegistry.make();
        const { add, remove } = notesIn(registry, limits);
        const ids = await Effect.runPromise(
          Effect.forEach(["a", "b", "c"], (one) => add(one)),
        );
        await Effect.runPromise(remove(ids[gone] ?? ""));
        await Effect.runPromise(add("d"));
        const now = registry.get(notesAtom).map(({ id }) => id);
        expect(new Set(now).size).toBe(3);
      }),
    );
  });
});
