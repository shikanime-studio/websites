import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fold, words } from "./search-text";

const letters = fc.stringMatching(/^[a-z0-9]{1,8}$/);
const letter = fc.stringMatching(/^[a-z0-9]$/);
const accent = fc.constantFrom("", "\u0301", "\u0300", "\u0302", "\u0308");

describe("fold", () => {
  it("doesn't see accents, capitals or how they are stored", async () => {
    await fc.assert(
      fc.property(fc.array(fc.tuple(letter, accent)), (marked) => {
        const text = marked.map(([plain]) => plain).join("");
        const written = marked.flat().join("");
        expect(fold(written)).toBe(text);
        expect(fold(written.normalize("NFC").toUpperCase())).toBe(text);
      }),
    );
  });

  it("changes nothing more the second time", async () => {
    await fc.assert(
      fc.property(fc.string({ unit: "grapheme" }), (text) => {
        expect(fold(fold(text))).toBe(fold(text));
      }),
    );
  });

  it("tells か from が", () => {
    expect(fold("か")).not.toBe(fold("が"));
  });
});

describe("words", () => {
  it("finds them, whatever is between", async () => {
    const between = fc.stringMatching(/^[ \t:,、]{1,3}$/);
    await fc.assert(
      fc.property(fc.array(letters), between, (typed, gap) => {
        expect(words(gap + typed.join(gap) + gap)).toEqual(typed);
      }),
    );
  });
});
