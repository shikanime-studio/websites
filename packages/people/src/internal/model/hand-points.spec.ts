import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  HandPointCount,
  HandSide,
  NumbersOfPalm,
  PalmCells,
  PalmSide,
  toHandPoints,
  toPalms,
} from "./hand-points";

const Count = 2016;

describe("toPalms", () => {
  it("tells each palm once, where it is, the surest first", async () => {
    const guess = fc.record({
      cell: fc.nat({ max: Count - 1 }),
      level: fc.double({ min: 0.1, max: 20, noNaN: true }),
      away: fc.double({ min: -5, max: 5, noNaN: true }),
    });
    const guesses = fc.uniqueArray(guess, {
      ...{ selector: ({ cell }) => cell, minLength: 1, maxLength: 20 },
    });
    await fc.assert(
      fc.property(guesses, (all) => {
        const numbers = new Float64Array(Count * NumbersOfPalm);
        const sure = new Float64Array(Count).fill(-10);
        for (const { cell, level, away } of all) {
          sure[cell] = level;
          numbers.set([away, away, 19.2, 19.2], cell * NumbersOfPalm);
        }
        const palms = toPalms(numbers, sure);
        const middles = all.map(({ cell, away }) =>
          PalmCells[cell]!.map((at) => at + away / PalmSide),
        );
        const scores = palms.map(({ score }) => score);
        expect(scores).toEqual(scores.toSorted((a, b) => b - a));
        for (const { middle } of palms) {
          expect(middles).toContainEqual([...middle]);
        }
        // Every guess is near one that was kept, and those are apart.
        const near = (a: readonly number[], b: readonly number[]) =>
          Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!) < 0.05;
        for (const one of middles) {
          expect(palms.some(({ middle }) => near(middle, one))).toBe(true);
        }
        palms.forEach(({ middle }, index) => {
          const others = palms.filter((_, at) => at !== index);
          expect(others.some((other) => near(other.middle, middle))).toBe(
            false,
          );
        });
      }),
    );
  });
});

describe("toHandPoints", () => {
  it("tells where points are, and is not sure of any that are missing", async () => {
    const number = fc.double({ min: -50, max: 300, noNaN: true });
    const share = fc.double({ min: 0, max: 1, noNaN: true });
    await fc.assert(
      fc.property(
        fc.array(number, {
          minLength: HandPointCount * 3,
          maxLength: HandPointCount * 3,
        }),
        ...([share, share, fc.nat({ max: HandPointCount - 1 })] as const),
        (numbers, sure, right, lost) => {
          const hand = toHandPoints(numbers, [sure], [right]);
          expect(hand.score).toBe(sure);
          expect(hand.isRight).toBe(right > 0.5);
          hand.points.forEach(([x, y], point) => {
            expect(x * HandSide).toBeCloseTo(numbers[point * 3]!, 6);
            expect(y * HandSide).toBeCloseTo(numbers[point * 3 + 1]!, 6);
          });
          const broken = numbers.with(lost * 3, Number.NaN);
          expect(toHandPoints(broken, [sure], [right]).score).toBe(0);
        },
      ),
    );
  });
});
