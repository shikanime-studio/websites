import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { make } from "./token";

describe("make", () => {
  it("has two digits for each byte, and is never the same", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 12, max: 64 }), (bytes) => {
        const token = make(bytes);
        expect(token).toMatch(new RegExp(`^[0-9a-f]{${2 * bytes}}$`));
        expect(make(bytes)).not.toBe(token);
      }),
    );
  });
});
