import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Bins } from "../scopes/histogram";
import { GrayCell, ScopeSize } from "../scopes/scopes";
import { countColorsOf, countLevelsOf, countPixelsOf } from "./counting";

const anySample = fc
  .record({
    width: fc.integer({ min: 1, max: 40 }),
    height: fc.integer({ min: 1, max: 10 }),
  })
  .chain(({ width, height }) =>
    fc
      .float32Array({
        ...{ min: 0, max: 1, noNaN: true },
        ...{ minLength: width * height * 4, maxLength: width * height * 4 },
      })
      .map((pixels) => ({ pixels, width, height })),
  );

const sum = (counts: Uint32Array) => counts.reduce((all, one) => all + one, 0);

describe("counting", () => {
  it("counts each pixel once in every channel", async () => {
    await fc.assert(
      fc.property(anySample, (sample) => {
        const pixels = sample.width * sample.height;
        expect(sum(countPixelsOf(sample))).toBe(pixels * 3);
        expect(sum(countLevelsOf(sample))).toBe(pixels * 3);
        expect(sum(countColorsOf(sample))).toBe(pixels);
      }),
    );
  });

  it("has the same levels in all columns together as in the histogram", async () => {
    await fc.assert(
      fc.property(anySample, (sample) => {
        const levels = countLevelsOf(sample);
        const rows = Array.from({ length: Bins * 3 }, (_, row) =>
          sum(levels.subarray(row * ScopeSize, (row + 1) * ScopeSize)),
        );
        expect(rows).toEqual([...countPixelsOf(sample)]);
      }),
    );
  });

  it("has every gray in the middle of the colors", async () => {
    await fc.assert(
      fc.property(fc.double({ min: 0, max: 1, noNaN: true }), (gray) => {
        const pixels = new Float32Array(4).fill(gray);
        const counts = countColorsOf({ pixels, width: 1, height: 1 });
        expect(counts[GrayCell * ScopeSize + GrayCell]).toBe(1);
      }),
    );
  });
});
