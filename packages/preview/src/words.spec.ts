import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { previewWords } from "./words";

describe("the words around a preview", () => {
  it("name the file where the English ones do, and are never empty", async () => {
    await fc.assert(
      fc.property(fc.string({ minLength: 1 }), (name) => {
        for (const words of Object.values(previewWords)) {
          for (const word of Object.values(words)) {
            if (typeof word === "string") expect(word).not.toBe("");
            else expect(word(name)).toContain(name);
          }
        }
      }),
    );
  });
});
