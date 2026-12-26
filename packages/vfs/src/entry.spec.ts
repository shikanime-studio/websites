import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isName } from "./entry";

describe("isName", () => {
  it("takes the names of photos", async () => {
    const photo = fc.tuple(
      fc.stringMatching(/^[\w\- éß日本()]{1,40}$/),
      fc.constantFrom(".RAF", ".jpg", ".xmp", ".tar.gz"),
    );
    await fc.assert(
      fc.property(photo, ([stem, extension]) => {
        expect(isName(stem + extension)).toBe(true);
      }),
    );
  });

  it("never takes one that leads elsewhere, or that a system refuses", async () => {
    const bad = fc.constantFrom(..."/\\:*?\"<>|\0\n");
    await fc.assert(
      fc.property(fc.string(), bad, fc.string(), (before, char, after) => {
        expect(isName(before + char + after)).toBe(false);
      }),
    );
    for (const name of ["", ".", "..", "a.", "a ", "\uD800", "é".repeat(128)]) {
      expect(isName(name)).toBe(false);
    }
  });
});
