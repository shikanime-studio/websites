import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { curveValue, fromMiddle } from "./lens-profile";

const within = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true });

/** Distances from the middle or not, rising. */
const curve = fc
  .uniqueArray(fc.integer({ min: 1, max: 12 }), { minLength: 2, maxLength: 12 })
  .chain((list) =>
    fc
      .array(within(-1, 1), { minLength: list.length, maxLength: list.length })
      .map((values) =>
        list
          .sort((a, b) => a - b)
          .map((at, i) => [at / 11, values[i]!] as const),
      ),
  );

describe("curveValue", () => {
  it("stays between the values around a distance", async () => {
    await fc.assert(
      fc.property(curve, within(0, 2), (pairs, distance) => {
        const before = pairs.findLast(([x]) => x <= distance) ?? pairs[0]!;
        const after = pairs.find(([x]) => x >= distance) ?? pairs.at(-1)!;
        const [low, high] = [before[1], after[1]].sort((a, b) => a - b);
        const value = curveValue(pairs, distance);
        expect(value).toBeGreaterThanOrEqual(low! - 1e-9);
        expect(value).toBeLessThanOrEqual(high! + 1e-9);
      }),
    );
  });
});

describe("fromMiddle", () => {
  it("starts in the middle, and changes no pair", async () => {
    await fc.assert(
      fc.property(curve, within(0, 1), (pairs, value) => {
        const whole = fromMiddle(pairs, value);
        expect(whole.slice(-pairs.length)).toEqual(pairs);
        expect(curveValue(whole, 0)).toBe(value);
        expect(fromMiddle(whole, value)).toEqual(whole);
      }),
    );
  });
});
