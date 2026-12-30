import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  BodyPointCount,
  BodySide,
  NumbersOfPoint,
  toBodyPoints,
} from "./body-points";

describe("toBodyPoints", () => {
  const Count = BodyPointCount * NumbersOfPoint;
  // Smaller ones would not say more, and are long to print.
  const numbers = fc.noShrink(
    fc.float32Array({
      ...{ minLength: Count, maxLength: Count },
      ...{ min: -300, max: 600, noNaN: true },
    }),
  );
  const share = fc.double({ min: 0, max: 1, noNaN: true });

  it("has fractions of the picture, and how surely each shows", async () => {
    await fc.assert(
      fc.property(numbers, share, (numbers, sure) => {
        const { points, shown, score } = toBodyPoints(numbers, [sure]);
        expect(score).toBe(sure);
        expect(points).toHaveLength(BodyPointCount);
        points.forEach(([x, y], point) => {
          const at = point * NumbersOfPoint;
          expect(x * BodySide).toBeCloseTo(numbers[at]!, 3);
          expect(y * BodySide).toBeCloseTo(numbers[at + 1]!, 3);
          const level = numbers[at + 3]!;
          if (Math.abs(level) > 1e-6) {
            expect(shown[point]! > 0.5).toBe(level > 0);
          }
        });
      }),
    );
  });

  it("is nobody when a point is nowhere, or missing", async () => {
    const nowhere = fc.constantFrom(Number.NaN, Infinity, -Infinity);
    const at = fc.nat({ max: BodyPointCount - 1 });
    await fc.assert(
      fc.property(numbers, at, nowhere, share, (numbers, at, bad, sure) => {
        const cut = numbers.slice(0, at * NumbersOfPoint);
        expect(toBodyPoints(cut, [sure]).score).toBe(0);
        numbers[at * NumbersOfPoint] = bad;
        expect(toBodyPoints(numbers, [sure]).score).toBe(0);
      }),
    );
  });
});
