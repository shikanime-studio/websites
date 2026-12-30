import { PhotoParts } from "@shikanime-studio/images/people";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { LookSide, ModelParts, toInput, toShares } from "./shares";

const Pixels = LookSide * LookSide;
const at = fc.nat({ max: Pixels - 1 });
const score = fc.double({ min: -50, max: 50, noNaN: true });

describe("toShares", () => {
  it("has the most of the part with the highest score, of all that is", async () => {
    const some = fc.array(score, { minLength: 6, maxLength: 6 });
    await fc.assert(
      fc.property(at, some, (pixel, list) => {
        const scores = new Float32Array(Pixels * ModelParts.length);
        scores.set(list, pixel * ModelParts.length);
        const { shares } = toShares(scores);
        const own = PhotoParts.map((_, part) => shares[part * Pixels + pixel]!);
        expect(own.reduce((a, b) => a + b)).toBeCloseTo(1, 5);
        const highest = Math.max(...scores.subarray(pixel * 6, pixel * 6 + 6));
        ModelParts.forEach((part, i) => {
          if (scores[pixel * 6 + i] !== highest) return;
          expect(own[PhotoParts.indexOf(part)]).toBe(Math.max(...own));
        });
        // The others have the same score for everything.
        const other = (pixel + 1) % Pixels;
        expect(shares[other]).toBeCloseTo(1 / 6, 5);
      }),
      { numRuns: 20 },
    );
  });
});

describe("toInput", () => {
  it("has the colors of each pixel, and leaves out how opaque it is", async () => {
    const byte = fc.nat({ max: 255 });
    await fc.assert(
      fc.property(at, byte, byte, byte, byte, (pixel, r, g, b, a) => {
        const pixels = new Uint8ClampedArray(Pixels * 4);
        pixels.set([r, g, b, a], pixel * 4);
        const input = toInput(pixels);
        [r, g, b].forEach((value, i) =>
          expect(input[pixel * 3 + i]).toBeCloseTo((2 * value) / 255 - 1, 5),
        );
        expect(input).toHaveLength(Pixels * 3);
      }),
      { numRuns: 20 },
    );
  });
});
