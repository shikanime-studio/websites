import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { packBlock } from "../../testings/arw";
import { readPackedPixels, shiftOf, toneCurveOf } from "./arw-packed";

const Highest = 0x7ff;
/** Values as they are in the file, so that steps can be told from curves. */
const plainCurve = Uint16Array.from({ length: Highest + 1 }, (_, i) => i);
const values = fc.array(fc.nat(Highest), { minLength: 16, maxLength: 16 });
/** The four corners that a camera writes, rising. */
const corners = fc
  .array(fc.nat(16380), { minLength: 4, maxLength: 4 })
  .map((list) => list.sort((a, b) => a - b));

describe("readPackedPixels", () => {
  it("is off by less than a step, and not at all at both ends", async () => {
    await fc.assert(
      fc.property(values, values, (even, odd) => {
        const bytes = new Uint8Array([...packBlock(even), ...packBlock(odd)]);
        const view = new DataView(bytes.buffer);
        const pixels = readPackedPixels(view, 32, 1, plainCurve);
        [even, odd].forEach((wanted, color) => {
          const [low, high] = [Math.min(...wanted), Math.max(...wanted)];
          const read = wanted.map((_, i) => pixels[color + i * 2]!);
          expect(Math.min(...read)).toBe(low);
          expect(Math.max(...read)).toBe(high);
          const step = 2 ** shiftOf(high - low);
          wanted.forEach((value, i) => {
            expect(value - read[i]!).toBeGreaterThanOrEqual(0);
            expect(value - read[i]!).toBeLessThan(step);
          });
        });
      }),
    );
  });

  it("refuses a block whose highest is below its lowest", async () => {
    await fc.assert(
      fc.property(fc.nat(Highest - 1), fc.nat(), (high, more) => {
        const low = high + 1 + (more % (Highest - high));
        const view = new DataView(new ArrayBuffer(32));
        view.setUint32(0, high | (low << 11), true);
        const read = () => readPackedPixels(view, 32, 1, plainCurve);
        expect(read).toThrow(RangeError);
      }),
    );
  });
});

describe("toneCurveOf", () => {
  it("never falls, and gets steeper from corner to corner", async () => {
    await fc.assert(
      fc.property(corners, (list) => {
        const curve = [...toneCurveOf(list)];
        expect(curve[0]).toBe(0);
        const steps = curve.slice(1).map((value, i) => value - curve[i]!);
        expect(steps.every((step, i) => step >= (steps[i - 1] ?? 2))).toBe(
          true,
        );
        // Two steps of the camera's curve, of 1 to 16 each.
        expect(steps.at(-1)).toBeLessThanOrEqual(32);
      }),
    );
  });
});

describe("shiftOf", () => {
  it("is the least that has seven bits reach", async () => {
    await fc.assert(
      fc.property(fc.nat(Highest), (range) => {
        const shift = shiftOf(range);
        expect(range >> shift).toBeLessThan(128);
        if (shift > 0) expect(range >> (shift - 1)).toBeGreaterThan(127);
      }),
    );
  });
});
