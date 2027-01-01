import type { Trouble } from "./trouble";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { troubles } from "../../testings/trouble";
import {
  decodeTroubles,
  encodeTroubles,
  troubleOf,
  uncaught,
  whereOf,
  withTrouble,
} from "./trouble";

const when = fc.integer({ min: 0 });
const words = fc.stringMatching(/^[A-Z][a-z ]{0,20}[a-z]$/);
const errors = fc
  .tuple(fc.constantFrom(Error, TypeError, RangeError), fc.string())
  .map(([Kind, message]) => new Kind(message));

const all = (list: readonly Trouble[], most: number) =>
  list.reduce<readonly Trouble[]>(
    (troubles, next) => withTrouble(troubles, next, { troubles: most }),
    [],
  );

describe("the list", () => {
  it("counts everything, and lists nothing twice in a row", async () => {
    await fc.assert(
      fc.property(fc.array(troubles, { maxLength: 50 }), (given) => {
        const list = all(given, 50);
        const count = (some: readonly Trouble[]) =>
          some.reduce((sum, { times }) => sum + times, 0);
        expect(count(list)).toBe(count(given));
        for (const [index, { at: _, times: __, ...one }] of list.entries()) {
          const { at: ___, times: ____, ...next } = list[index + 1] ?? {};
          expect(next).not.toEqual(one);
        }
        expect(list[0]?.at).toBe(given.at(-1)?.at);
      }),
    );
  });

  it("never grows past its end", async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 50 }),
        fc.array(troubles, { maxLength: 200 }),
        (most, given) => {
          expect(all(given, most).length).toBeLessThanOrEqual(most);
        },
      ),
    );
  });

  it("is the same after it was stored, and empty when that is damaged", async () => {
    await fc.assert(
      fc.property(fc.array(troubles), fc.string(), (list, damaged) => {
        expect(decodeTroubles(encodeTroubles(list))).toEqual(list);
        expect(decodeTroubles(`${damaged}{`)).toEqual([]);
      }),
    );
    expect(decodeTroubles(null)).toEqual([]);
  });
});

describe("what was logged", () => {
  it("has the words, and the class and words of the error", async () => {
    await fc.assert(
      fc.property(words, errors, when, (text, error, at) => {
        const trouble = troubleOf([`${text}:`, error], at);
        expect(trouble).toMatchObject({ at, text, name: error.name, times: 1 });
        expect(trouble.said ?? "").toBe(error.message);
      }),
    );
  });

  it("keeps a second text apart from the first, as it can be a name", async () => {
    await fc.assert(
      fc.property(words, fc.string(), when, (text, said, at) => {
        expect(troubleOf([text, said], at)).toEqual({
          ...{ at, text, said, times: 1 },
        });
        expect(troubleOf(text, at)).toEqual({ at, text, times: 1 });
      }),
    );
  });
});

describe("where an error was", () => {
  const file = fc.stringMatching(/^[a-z][\w-]{0,12}\.(?:js|tsx?)$/);
  const line = fc.integer({ min: 1, max: 99_999 });
  const stacks = {
    chrome: (at: string, message: string) =>
      `Error: ${message}\n    at draw (${at})\n    at other.js:1:1`,
    firefox: (at: string) => `draw@${at}\nother@http://localhost/other.js:1:1`,
  };

  it("is the top of the stack, in every browser and without an address", async () => {
    await fc.assert(
      fc.property(
        file,
        line,
        line,
        fc.constantFrom("", "?v=1f2e", "?t=17"),
        fc.string({ minLength: 1 }),
        fc.constantFrom(stacks.chrome, stacks.firefox),
        (name, row, column, version, message, stackOf) => {
          const error = new Error(message);
          error.stack = stackOf(
            `https://fade.example/assets/${name}${version}:${row}:${column}`,
            message,
          );
          const place = `${name}:${row}:${column}`;
          expect(whereOf(error)).toBe(place);
          expect(uncaught(error, 0).where).toBe(place);
        },
      ),
      // Words that are in the name of the file too.
      {
        examples: [
          ["a.js", 1, 1, "", "a", stacks.firefox],
          ["a.js", 1, 1, "", "a", stacks.chrome],
        ],
      },
    );
  });

  it("is not told by what is no error", async () => {
    await fc.assert(
      fc.property(fc.anything(), when, (thrown, at) => {
        fc.pre(!(thrown instanceof Error));
        expect(uncaught(thrown, at)).toMatchObject({ at, name: "Unknown" });
      }),
    );
  });
});
