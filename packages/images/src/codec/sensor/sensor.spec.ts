import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  haveBits,
  isSensible,
  packedLengthOf,
  patternOf,
  plainPixels,
  unpackPixels,
} from "./sensor";

describe("unpackPixels", () => {
  it("reads bits in the order each generation of cameras wrote them", () => {
    const bytes = (...values: number[]) =>
      new DataView(new Uint8Array(values).buffer);
    // The first bytes of an X-Pro1 and of an X-A5, with LibRaw's reading.
    expect([
      ...unpackPixels(bytes(67, 53, 84, 119, 178, 83, 53, 149), 5, 12, false),
    ]).toEqual([1347, 1347, 631, 1339, 1333]);
    expect([
      ...unpackPixels(bytes(51, 101, 221, 49, 49, 65, 86, 29), 4, 14, true),
    ]).toEqual([3191, 5715, 3189, 5697]);
  });
});

describe("packedLengthOf", () => {
  it("has room for every bit, in as few words as that takes", async () => {
    await fc.assert(
      fc.property(
        fc.nat(10_000),
        fc.integer({ min: 8, max: 16 }),
        (n, bits) => {
          const length = packedLengthOf(n, bits);
          expect(length % 4).toBe(0);
          expect(length * 8).toBeGreaterThanOrEqual(n * bits);
          expect(length * 8 - n * bits).toBeLessThan(32);
        },
      ),
    );
  });
});

describe("plainPixels", () => {
  it("reads from an even and an odd byte alike", async () => {
    await fc.assert(
      fc.property(fc.uint16Array(), fc.nat(5), (pixels, start) => {
        const bytes = new Uint8Array(start + pixels.length * 2);
        bytes.set(new Uint8Array(pixels.buffer), start);
        const view = new DataView(bytes.buffer);
        expect(plainPixels(view, start, pixels.length)).toEqual(pixels);
      }),
    );
  });
});

describe("patternOf", () => {
  it("repeats a cell in both directions", async () => {
    const color = fc.nat(2);
    const cell = fc.tuple(color, color, color, color);
    await fc.assert(
      fc.property(cell, fc.nat(5), fc.nat(5), (colors, x, y) => {
        const expected = colors[(y % 2) * 2 + (x % 2)];
        expect(patternOf(colors)[y * 6 + x]).toBe(expected);
      }),
    );
  });
});

describe("haveBits", () => {
  it("lets a stray pixel pass, and not many", async () => {
    const bits = fc.integer({ min: 8, max: 15 });
    await fc.assert(
      fc.property(bits, fc.nat(4000), (depth, strays) => {
        const pixels = new Uint16Array(4000).fill(2 ** depth - 1);
        expect(haveBits(pixels, depth)).toBe(true);
        pixels.fill(2 ** depth, 0, strays);
        expect(haveBits(pixels, depth)).toBe(strays <= 4);
      }),
    );
  });
});

describe("isSensible", () => {
  const good = {
    crop: { x: 0, y: 0, width: 6, height: 6 },
    ...{ black: 512, white: 15360 },
    whiteBalance: [2, 1, 1.5],
  } as const;

  it("takes what cameras write, and none of what damage does", () => {
    expect(isSensible(good)).toBe(true);
    for (const damage of [
      { crop: { ...good.crop, width: 0 } },
      { crop: { ...good.crop, height: -4 } },
      ...[{ black: 15360 }, { black: Number.NaN }],
      ...[0, 1000, Number.NaN, Infinity].map((red) => ({
        whiteBalance: [red, 1, 1] as const,
      })),
    ]) {
      expect(isSensible({ ...good, ...damage })).toBe(false);
    }
  });
});
