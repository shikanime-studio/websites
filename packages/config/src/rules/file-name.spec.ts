import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isNamedIn } from "./file-name";

/** Words as a name is made of, each with more than one letter. */
const words = fc.array(fc.stringMatching(/^[a-z]{2,6}\d?$/), {
  minLength: 2,
  maxLength: 4,
});
const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const written = (all: string[]) => ({
  kebab: all.join("-"),
  pascal: all.map(capital).join(""),
  camel: all.map((word, at) => (at === 0 ? word : capital(word))).join(""),
});
const way = fc.constantFrom("kebab", "camel", "pascal");
const ending = fc.constantFrom(".ts", ".tsx", ".spec.ts", ".worker.ts");

describe("how a file is called", () => {
  it("takes a name in its own way only, whatever comes after the dot", async () => {
    await fc.assert(
      fc.property(words, way, way, ending, (all, wanted, used, end) => {
        const path = `/src/Some_Folder/${written(all)[used]}${end}`;
        expect(isNamedIn(wanted, path)).toBe(wanted === used);
      }),
    );
  });

  it("leaves an index, a leading line and the signs of a route alone", async () => {
    await fc.assert(
      fc.property(words, way, (all, used) => {
        const name = written(all)[used];
        expect(isNamedIn(used, "index.ts")).toBe(true);
        expect(isNamedIn(used, `__${name}.tsx`)).toBe(true);
        expect(isNamedIn(used, `$${name}.tsx`)).toBe(true);
      }),
    );
  });

  it("takes a word of one letter, and no word in capitals", () => {
    expect(isNamedIn("pascal", "XAxis.tsx")).toBe(true);
    expect(isNamedIn("pascal", "SVGIcon.tsx")).toBe(false);
  });
});
