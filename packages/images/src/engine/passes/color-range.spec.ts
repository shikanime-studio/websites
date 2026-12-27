import type { Rgb } from "../color-math";
import type { ColorRange } from "./color-range";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hueRgb, measureColor } from "../color-math";
import { everyColor, GrayChroma, rangeOf, rangeWeight } from "./color-range";

const unit = fc.double({ min: 0, max: 1, noNaN: true });
const rgb: fc.Arbitrary<Rgb> = fc.tuple(unit, unit, unit);
const strong = rgb.filter((color) => measureColor(color).chroma > GrayChroma);
const pair = fc.tuple(unit, unit).map(([a, b]) => (a < b ? [a, b] : [b, a]));
const range: fc.Arbitrary<ColorRange> = fc
  .record({
    ...{ hue: unit, hueWidth: unit, softness: unit, inverted: fc.boolean() },
    ...{ saturation: pair, brightness: pair },
  })
  .map(({ saturation, brightness, ...others }) => ({
    ...others,
    ...{ saturationLow: saturation[0]!, saturationHigh: saturation[1]! },
    ...{ brightnessLow: brightness[0]!, brightnessHigh: brightness[1]! },
  }));

describe("rangeWeight", () => {
  it("is all of any color unless something is limited", async () => {
    await fc.assert(
      fc.property(rgb, unit, (color, softness) => {
        expect(rangeWeight({ ...everyColor, softness }, color)).toBe(1);
      }),
    );
  });

  it("is a share, and inverted what is left of it", async () => {
    await fc.assert(
      fc.property(range, rgb, (some, color) => {
        const weight = rangeWeight(some, color);
        expect(weight).toBeGreaterThanOrEqual(0);
        expect(weight).toBeLessThanOrEqual(1);
        const other = { ...some, inverted: !some.inverted };
        expect(weight + rangeWeight(other, color)).toBeCloseTo(1, 5);
      }),
    );
  });

  it("only takes more as a range gets wider or softer", async () => {
    await fc.assert(
      fc.property(range, rgb, unit, (some, color, by) => {
        const narrow = { ...some, inverted: false };
        const more = (value: number) => value + (1 - value) * by;
        const less = (value: number) => value * (1 - by);
        const wider = {
          ...narrow,
          hueWidth: more(some.hueWidth),
          saturationLow: less(some.saturationLow),
          saturationHigh: more(some.saturationHigh),
          brightnessLow: less(some.brightnessLow),
          brightnessHigh: more(some.brightnessHigh),
        };
        const softer = { ...narrow, softness: more(some.softness) };
        const weight = rangeWeight(narrow, color) - 1e-5;
        expect(rangeWeight(wider, color)).toBeGreaterThanOrEqual(weight);
        expect(rangeWeight(softer, color)).toBeGreaterThanOrEqual(weight);
      }),
    );
  });

  it("goes around the wheel, and leaves grays out of a hue", async () => {
    await fc.assert(
      fc.property(unit, unit, unit, (hue, away, gray) => {
        const some = { ...everyColor, hue, hueWidth: 0.2, softness: 0 };
        const at = (by: number) => rangeWeight(some, hueRgb(hue + 1 + by));
        expect(at(away * 0.098)).toBe(1);
        expect(at(-away * 0.098)).toBe(1);
        expect(at(0.102 + away * 0.796)).toBe(0);
        expect(rangeWeight(some, [gray, gray, gray])).toBe(0);
      }),
    );
  });
});

describe("rangeOf", () => {
  it("has every color in it that was picked, grays too", async () => {
    await fc.assert(
      fc.property(fc.array(rgb, { minLength: 1, maxLength: 12 }), (colors) => {
        const picked = rangeOf(colors);
        for (const color of colors) {
          expect(rangeWeight(picked, color)).toBeCloseTo(1, 5);
        }
      }),
    );
  });

  it("grows by what is added, and loses nothing", async () => {
    const colors = fc.array(strong, { minLength: 1, maxLength: 6 });
    await fc.assert(
      fc.property(colors, colors, (first, second) => {
        const grown = rangeOf(second, rangeOf(first));
        for (const color of [...first, ...second]) {
          expect(rangeWeight(grown, color)).toBeCloseTo(1, 5);
        }
      }),
    );
  });

  it("is of that hue, not the opposite one", async () => {
    await fc.assert(
      fc.property(unit, (hue) => {
        const picked = rangeOf([hueRgb(hue)]);
        expect(picked.hueWidth).toBeLessThan(0.1);
        expect(rangeWeight(picked, hueRgb(hue + 0.5))).toBe(0);
        expect(rangeWeight(picked, [0.5, 0.5, 0.5])).toBe(0);
      }),
    );
  });

  it("stays as it was without a color", async () => {
    await fc.assert(
      fc.property(range, (some) => {
        expect(rangeOf([], some)).toEqual(some);
        expect(rangeOf([])).toEqual(everyColor);
      }),
    );
  });
});
