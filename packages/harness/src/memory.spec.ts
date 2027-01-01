import { Effect, Exit } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as Memory from "./memory";

/** Notes that are kept as an app would. */
function kept() {
  let notes: ReadonlyArray<Memory.Note> = [];
  let last = 0;
  const store: Memory.Store = {
    notes: Effect.sync(() => notes),
    add: (text) =>
      Effect.sync(() => {
        last += 1;
        notes = [...notes, { id: `note-${last}`, text }];
        return `note-${last}`;
      }),
    remove: (id) =>
      Effect.sync(() => {
        notes = notes.filter((note) => note.id !== id);
      }),
  };
  const tools = new Map(
    Memory.tools(store).map((tool) => [tool.name, tool.run]),
  );
  const use = (name: string, input: unknown) =>
    Effect.runPromiseExit(
      tools.get(name)?.(input) ?? Effect.die(`There is no ${name}`),
    );
  return { use, now: () => notes };
}

const text = fc.stringMatching(/^[A-Z][a-z"\n ]{0,30}[a-z]$/);

describe("the memory", () => {
  it("has what was noted and not forgotten, and tells all of it", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.record({ text, isForgotten: fc.boolean() }), {
          maxLength: 6,
        }),
        async (all) => {
          const { use, now } = kept();
          for (const one of all) await use("remember", { text: one.text });
          for (const [at, { isForgotten }] of all.entries()) {
            if (isForgotten) await use("forget", { id: `note-${at + 1}` });
          }
          const left = all.filter(({ isForgotten }) => !isForgotten);
          expect(now().map((note) => note.text)).toEqual(
            left.map((one) => one.text),
          );
          const told = Memory.told(now());
          // One line for each, so that no note can pass for another.
          expect(told === "" ? 0 : told.split("\n").length - 1).toBe(
            left.length,
          );
          for (const one of left) {
            expect(told).toContain(JSON.stringify(one.text));
          }
        },
      ),
    );
  });

  it("refuses what it can't read, and changes nothing then", async () => {
    await fc.assert(
      fc.asyncProperty(
        text,
        fc.constantFrom(
          ["remember", {}],
          ["remember", { text: "  " }],
          ["forget", {}],
          ["forget", { id: "note-9" }],
        ),
        async (one, [name = "", input]) => {
          const { use, now } = kept();
          await use("remember", { text: one });
          const before = now();
          expect(Exit.isFailure(await use(String(name), input))).toBe(true);
          expect(now()).toEqual(before);
        },
      ),
    );
  });
});
