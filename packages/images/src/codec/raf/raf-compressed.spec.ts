import type { CompressedFixture } from "../../testings/raf-compressed";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { XTrans } from "../../testings/raf";
import { compressPixels } from "../../testings/raf-compressed";
import { patternOf } from "../sensor/sensor";
import {
  guessEven,
  guessOdd,
  placesOf,
  precisionOf,
  readCompressedHeader,
  readCompressedPixels,
  XTransOrder,
} from "./raf-compressed";

const viewOf = ({ buffer, byteOffset, byteLength }: Uint8Array) =>
  new DataView(buffer, byteOffset, byteLength);

const read = (bytes: Uint8Array, pattern: readonly number[]) => {
  const data = viewOf(bytes);
  return readCompressedPixels(data, readCompressedHeader(data)!, pattern);
};

const sensors = [
  { isXTrans: true, pattern: XTrans },
  { isXTrans: false, pattern: patternOf([0, 1, 1, 2]) },
] as const;

/** From flat to pure noise, so that short and long corrections are written. */
const photo = fc
  .record({
    sensor: fc.constantFrom(...sensors),
    bits: fc.constantFrom(12, 14, 16),
    groups: fc.integer({ min: 1, max: 3 }),
    // One strip, two, and one that is only just begun.
    width: fc.constantFrom(12, 96, 768, 780),
    noise: fc.integer({ min: 0, max: 16 }),
    seed: fc.nat(),
  })
  .map(({ sensor, bits, groups, width, noise, seed }) => {
    const height = groups * 6;
    const highest = 2 ** bits - 1;
    let state = seed;
    const data = Uint16Array.from({ length: width * height }, (_, i) => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const smooth = (highest / 2) * (1 + Math.sin(i / 50 + seed));
      const rough = (state >>> 8) % 2 ** Math.min(noise, bits);
      return Math.min(highest, Math.floor(smooth) ^ rough);
    });
    return { ...sensor, bits, width, height, data };
  });

const largestGap = (a: Uint16Array, b: Uint16Array): number =>
  a.reduce((most, value, i) => Math.max(most, Math.abs(value - b[i]!)), 0);

describe("readCompressedPixels", () => {
  it("gives back every pixel of a lossless file", async () => {
    await fc.assert(
      fc.property(photo, (fixture) => {
        const pixels = read(compressPixels(fixture), fixture.pattern);
        expect(largestGap(pixels, fixture.data)).toBe(0);
      }),
      { numRuns: 60 },
    );
  });

  it("is never further off than a lossy file says", async () => {
    await fc.assert(
      fc.property(photo, fc.integer({ min: 0, max: 40 }), (fixture, most) => {
        const bases = (strip: number, group: number) =>
          Math.max(0, most - 7 * ((strip + group) % 3));
        const lossy: CompressedFixture = { ...fixture, bases };
        const pixels = read(compressPixels(lossy), fixture.pattern);
        expect(largestGap(pixels, fixture.data)).toBeLessThanOrEqual(most);
      }),
      { numRuns: 60 },
    );
  });

  it("stops at any damage, with an error that is expected", async () => {
    const damage = fc.array(fc.tuple(fc.nat(), fc.nat(0xff)), {
      minLength: 1,
      maxLength: 8,
    });
    await fc.assert(
      fc.property(photo, damage, fc.nat(), (fixture, changes, cut) => {
        const bytes = compressPixels(fixture);
        for (const [at, value] of changes) {
          bytes[16 + (at % (bytes.length - 16))] = value;
        }
        for (const end of [bytes.length, 16 + (cut % (bytes.length - 15))]) {
          try {
            const pixels = read(bytes.subarray(0, end), fixture.pattern);
            expect(pixels).toHaveLength(fixture.data.length);
          } catch (error) {
            expect(error).toBeInstanceOf(RangeError);
          }
        }
      }),
      { numRuns: 60 },
    );
  });
});

describe("placesOf", () => {
  it("takes every sample of the file for one pixel, and no other", () => {
    for (const { isXTrans, pattern } of sensors) {
      const places = [...placesOf(isXTrans, pattern)];
      expect(new Set(places).size).toBe(places.length);
      if (!isXTrans) continue;
      const stride = 514;
      const coded = new Map(
        XTransOrder.flat().map(({ line, coded }) => [line, coded]),
      );
      for (const at of places) {
        const line = Math.floor(at / stride);
        const place = (at % stride) - 1;
        const isInFile =
          place % 2 === 1 || (coded.get(line)! & (place & 2 ? 2 : 1)) !== 0;
        expect(isInFile).toBe(true);
      }
    }
  });
});

describe("guesses", () => {
  it("lie between the samples they are made from", async () => {
    const sample = fc.nat(0xffff);
    const around = fc.tuple(sample, sample, sample, sample);
    await fc.assert(
      fc.property(around, sample, ([a, b, c, d], e) => {
        const even = guessEven(a, b, c, d);
        expect(even).toBeGreaterThanOrEqual(Math.min(a, b, c, d));
        expect(even).toBeLessThanOrEqual(Math.max(a, b, c, d));
        const odd = guessOdd(a, b, c, d, e);
        expect(odd).toBeGreaterThanOrEqual(Math.min(a, d, e));
        expect(odd).toBeLessThanOrEqual(Math.max(a, d, e));
      }),
    );
  });
});

describe("precisionOf", () => {
  it("has the levels rise evenly, alike on both sides", async () => {
    const bits = fc.constantFrom(12, 14, 16);
    await fc.assert(
      fc.property(fc.nat(255), bits, (base, depth) => {
        const highest = 2 ** depth - 1;
        const { levels, corrections, step, bits } = precisionOf(base, highest);
        expect(levels[highest]).toBe(0);
        expect(levels[highest + base]).toBe(0);
        expect(levels[0]).toBe(-4);
        let isEven = true;
        for (let i = 1; i <= highest; i++) {
          const [up, down] = [levels[highest + i]!, levels[highest - i]!];
          isEven &&= up === -down && up >= levels[highest + i - 1]!;
        }
        expect(isEven).toBe(true);
        expect(corrections * step).toBeGreaterThan(highest);
        expect(2 ** bits).toBeGreaterThanOrEqual(corrections);
      }),
      { numRuns: 30 },
    );
  });
});

describe("readCompressedHeader", () => {
  it("knows only what it can read", async () => {
    const wrong = fc.constantFrom(0, 1, 4, 10, 11, 13, 15);
    await fc.assert(
      fc.property(photo, wrong, (fixture, at) => {
        const bytes = compressPixels(fixture);
        const { width, height, bits, isXTrans } = fixture;
        const header = { isLossless: true, isXTrans, bits, width, height };
        expect(readCompressedHeader(viewOf(bytes))).toMatchObject(header);
        bytes[at]! ^= 0x01;
        expect(readCompressedHeader(viewOf(bytes))).toBeNull();
        expect(readCompressedHeader(viewOf(bytes.subarray(0, 15)))).toBeNull();
      }),
      { numRuns: 20 },
    );
  });
});
