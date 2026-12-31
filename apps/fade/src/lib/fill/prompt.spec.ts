import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { promptFor } from "./prompt";

describe("what a model is told", () => {
  it("holds the words, or asks for the thing to be gone without any", async () => {
    await fc.assert(
      fc.property(fc.string(), (text) => {
        const wanted = text.trim();
        const told = promptFor(text);
        if (wanted === "") expect(told).toBe(promptFor(""));
        else expect(told).toContain(`this: ${wanted}.`);
      }),
    );
    expect(promptFor(" ")).toContain("had never been there");
  });
});
