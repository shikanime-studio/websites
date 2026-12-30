import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pickChannels, toDepth, toFileBytes } from "./pixels";

const word = fc.nat(0xffff);
const words = fc
  .array(fc.tuple(word, word, word, word), { maxLength: 40 })
  .map((pixels) => Uint16Array.from(pixels.flat()));
const fractions = words.map((it) => Float32Array.from(it, (n) => n / 4096));

describe("toDepth", () => {
  it("is the closest number that fewer bits have", async () => {
    await fc.assert(
      fc.property(word, fc.constantFrom(8, 10, 12, 16), (value, depth) => {
        const most = 2 ** depth - 1;
        const error = Math.abs(toDepth(value, depth) / most - value / 0xffff);
        expect(error).toBeLessThanOrEqual(0.5 / most + 1e-12);
      }),
    );
  });
});

describe("pickChannels", () => {
  it("leaves out nothing but opacity", async () => {
    await fc.assert(
      fc.property(fc.oneof(words, fractions), (pixels) => {
        expect(pickChannels(pixels, 4)).toEqual(pixels);
        const picked = pickChannels(pixels, 3);
        expect(picked.constructor).toBe(pixels.constructor);
        expect([...picked]).toEqual([...pixels].filter((_, i) => i % 4 !== 3));
      }),
    );
  });
});

describe("toFileBytes", () => {
  it("has the highest byte of each number first", async () => {
    await fc.assert(
      fc.property(words, fractions, (whole, fraction) => {
        const two = toFileBytes(whole, 16);
        const view = new DataView(two.buffer);
        expect(two).toHaveLength(whole.length * 2);
        whole.forEach((it, i) => expect(view.getUint16(i * 2)).toBe(it));
        expect([...toFileBytes(whole, 8)]).toEqual(
          Array.from(whole, (it) => toDepth(it, 8)),
        );
        const four = new DataView(toFileBytes(fraction, 32).buffer);
        fraction.forEach((it, i) => expect(four.getFloat32(i * 4)).toBe(it));
      }),
    );
  });
});
