import type { Matrix, Vector } from "./color-space";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  ColorSpaceIdSchema,
  colorSpaces,
  fromSrgb,
  invert,
  multiply,
  ProfileWhite,
  toProfile,
  transform,
  transpose,
} from "./color-space";

const level = fc.double({ min: 0, max: 1, noNaN: true });
const color = fc.tuple(level, level, level);
const space = fc.constantFrom(...ColorSpaceIdSchema.literals);
const Same: Matrix = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

const expectClose = (
  actual: readonly number[],
  expected: readonly number[],
  digits = 6,
) =>
  actual.forEach((value, i) => expect(value).toBeCloseTo(expected[i]!, digits));

describe("matrices", () => {
  const some = fc.double({ min: -2, max: 2, noNaN: true });
  const row = fc.tuple(some, some, some);
  /** Far enough from one that can't be undone. */
  const matrix = fc.tuple(row, row, row).map(([a, b, c]): Matrix => [
    [a[0] + 9, a[1], a[2]],
    [b[0], b[1] + 9, b[2]],
    [c[0], c[1], c[2] + 9],
  ]);

  it("follow one another, are undone, and turned over twice", async () => {
    await fc.assert(
      fc.property(matrix, matrix, row, (a, b, vector: Vector) => {
        expectClose(
          transform(multiply(a, b), vector),
          transform(a, transform(b, vector)),
        );
        expectClose(multiply(invert(a), a).flat(), Same.flat());
        expect(transpose(transpose(a))).toEqual(a);
      }),
    );
  });
});

describe("color spaces", () => {
  it("all have the same white, and profiles have it too", async () => {
    await fc.assert(
      fc.property(space, level, (id, gray) => {
        expectClose(transform(fromSrgb(id), [gray, gray, gray]), [
          ...[gray, gray, gray],
        ]);
        expectClose(
          transform(toProfile(colorSpaces[id]), [1, 1, 1]),
          ProfileWhite,
        );
      }),
    );
  });

  it("leave the colors of sRGB as they are, in sRGB", () => {
    expectClose(fromSrgb("srgb").flat(), Same.flat());
  });

  it("have room for every color of sRGB", async () => {
    await fc.assert(
      fc.property(space, color, (id, rgb) => {
        for (const value of transform(fromSrgb(id), rgb)) {
          expect(value).toBeGreaterThan(-1e-3);
          expect(value).toBeLessThan(1 + 1e-3);
        }
      }),
    );
  });
});
