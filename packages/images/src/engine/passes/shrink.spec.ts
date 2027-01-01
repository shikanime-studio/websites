import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { copyFor } from "./shrink";

const shares = fc.double({ min: 0.01, max: 1, noNaN: true });
const sizes = fc.integer({ min: 1, max: 16384 });

describe("copyFor", () => {
  it("keeps enough pixels to average, and never many", async () => {
    await fc.assert(
      fc.property(sizes, shares, (size, share) => {
        const across = size * share;
        const left = across / 2 ** copyFor(across);
        expect(left).toBeLessThan(8);
        expect(left).toBeGreaterThanOrEqual(Math.min(across, 4));
      }),
    );
  });

  it("takes a copy that there is", async () => {
    await fc.assert(
      fc.property(sizes, shares, (size, share) => {
        const copy = copyFor(size * share);
        expect(Number.isInteger(copy)).toBe(true);
        expect(copy).toBeLessThanOrEqual(Math.floor(Math.log2(size)));
      }),
    );
  });
});
