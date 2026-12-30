import type { Place } from "./faces";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { areaOf, clip, sideOf } from "./clip";

const number = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true });

/** A shape around a middle, as far from it as each of the corners says. */
const around = (
  [x, y]: Place,
  corners: readonly number[],
  way: number,
): Place[] =>
  corners.map((away, index) => {
    const turn = (way * index * 2 * Math.PI) / corners.length;
    return [x + Math.cos(turn) * away, y + Math.sin(turn) * away];
  });

const middle = fc.tuple(number(-1, 1), number(-1, 1));
const way = fc.constantFrom(-1, 1);
/** With dents or without. */
const anyShape = fc
  .tuple(middle, fc.array(number(0.2, 1), { minLength: 3, maxLength: 12 }), way)
  .map((some) => around(...some));
const round = fc
  .record({ middle, away: number(0.2, 1), way, corners: fc.nat({ max: 12 }) })
  .map(({ middle, away, way, corners }) =>
    around(middle, Array.from<number>({ length: corners + 3 }).fill(away), way),
  );

const size = (shape: readonly Place[]) => Math.abs(areaOf(shape));
const isWithin = (within: readonly Place[], place: Place) =>
  within.every(
    (a, index) =>
      Math.sign(areaOf(within)) *
        sideOf(a, within[(index + 1) % within.length]!, place) >
      -1e-9,
  );

describe("clip", () => {
  it("leaves nothing outside, and is no larger than either", async () => {
    await fc.assert(
      fc.property(anyShape, round, (shape, within) => {
        const left = clip(shape, within);
        expect(left.every((place) => isWithin(within, place))).toBe(true);
        expect(size(left)).toBeLessThan(size(shape) + 1e-9);
        expect(size(left)).toBeLessThan(size(within) + 1e-9);
      }),
    );
  });

  it("keeps all of what is inside, and nothing of what is apart", async () => {
    await fc.assert(
      fc.property(anyShape, round, (shape, within) => {
        const [x, y] = within[0]!;
        const small = within.map(([a, b]): Place => [
          a * 0.5 +
            within.reduce((sum, [one]) => sum + one, 0) / within.length / 2,
          b * 0.5 +
            within.reduce((sum, [, one]) => sum + one, 0) / within.length / 2,
        ]);
        expect(clip(small, within)).toEqual(small);
        const far = shape.map(([a, b]): Place => [a + x + 9, b + y]);
        expect(clip(far, within)).toEqual([]);
      }),
    );
  });

  it("parts a shape into what is in and what is not", async () => {
    // On both sides of a wall that goes through all of it.
    await fc.assert(
      fc.property(anyShape, number(-1, 1), (shape, wall) => {
        const half = (from: number, to: number): Place[] => [
          ...([
            [from, -9],
            [to, -9],
            [to, 9],
            [from, 9],
          ] as const),
        ];
        const [one, other] = [half(-9, wall), half(wall, 9)];
        expect(size(clip(shape, one)) + size(clip(shape, other))).toBeCloseTo(
          size(shape),
          9,
        );
      }),
    );
  });
});
