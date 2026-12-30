import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { attempt } from "./attempt";

describe("attempt", () => {
  it("gives what came back, and the other one when it throws", async () => {
    await fc.assert(
      fc.property(fc.anything(), fc.anything(), (value, otherwise) => {
        expect(attempt(() => value, otherwise)).toBe(value);
        expect(
          attempt(() => {
            throw value;
          }, otherwise),
        ).toBe(otherwise);
      }),
    );
  });
});
