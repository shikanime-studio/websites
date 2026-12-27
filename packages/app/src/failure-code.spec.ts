import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { failureCode } from "./failure-code";

const code = fc.stringMatching(/^[a-z]\w{0,20}$/);

describe("failureCode", () => {
  it("gives a code as it is", async () => {
    await fc.assert(
      fc.property(code, (error) => {
        expect(failureCode({ error })).toBe(error);
      }),
    );
  });

  it("never gives a sentence, a link or anything that is not text", async () => {
    const sentence = fc
      .tuple(code, fc.constantFrom(" ", "<", "/", ":", "."), code)
      .map((parts) => parts.join(""));
    await fc.assert(
      fc.property(fc.oneof(sentence, fc.integer(), fc.object()), (error) => {
        expect(failureCode({ error })).toBeUndefined();
      }),
    );
  });
});
