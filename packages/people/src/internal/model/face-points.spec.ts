import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { FaceSide, toFaceInput, toFacePoints } from "./face-points";

const Count = 478;

describe("toFaceInput", () => {
  it("has the colors of each pixel from 0 to 1, without its cover", async () => {
    const at = fc.nat({ max: FaceSide * FaceSide - 1 });
    const pixel = fc.uint8Array({ minLength: 4, maxLength: 4 });
    await fc.assert(
      fc.property(at, pixel, (at, color) => {
        const pixels = new Uint8ClampedArray(FaceSide * FaceSide * 4);
        pixels.set(color, at * 4);
        const input = toFaceInput(pixels);
        const here = input.slice(at * 3, at * 3 + 3);
        here.forEach((value, i) => {
          expect(value).toBeCloseTo(color[i]! / 255, 6);
        });
        const total = input.reduce((sum, value) => sum + value, 0);
        expect(total).toBeCloseTo(
          here.reduce((sum, value) => sum + value, 0),
          6,
        );
      }),
      { numRuns: 20 },
    );
  });
});

describe("toFacePoints", () => {
  const level = fc.double({ min: -50, max: 50, noNaN: true });
  // Smaller ones would not say more, and are long to print.
  const numbers = fc.noShrink(
    fc.float32Array({
      ...{ minLength: Count * 3, maxLength: Count * 3 },
      ...{ min: -300, max: 600, noNaN: true },
    }),
  );

  it("has fractions of the picture, and is surer the higher the number", async () => {
    await fc.assert(
      fc.property(numbers, level, level, (numbers, one, other) => {
        const { points, score } = toFacePoints(numbers, [one]);
        expect(points).toHaveLength(Count);
        points.forEach(([x, y], i) => {
          expect(x * FaceSide).toBeCloseTo(numbers[i * 3]!, 3);
          expect(y * FaceSide).toBeCloseTo(numbers[i * 3 + 1]!, 3);
        });
        if (Math.abs(one) > 1e-6) expect(score > 0.5).toBe(one > 0);
        const second = toFacePoints(numbers, [other]).score;
        if (one > other) expect(score).toBeGreaterThanOrEqual(second);
      }),
      { numRuns: 20 },
    );
  });

  it("is no face when a point is nowhere", async () => {
    const nowhere = fc.constantFrom(Number.NaN, Infinity, -Infinity);
    const at = fc.nat({ max: Count - 1 });
    await fc.assert(
      fc.property(numbers, at, nowhere, level, (numbers, at, bad, sure) => {
        numbers[at * 3] = bad;
        expect(toFacePoints(numbers, [sure]).score).toBe(0);
      }),
      { numRuns: 20 },
    );
  });
});
