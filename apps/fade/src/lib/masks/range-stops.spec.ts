import { everyColor } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import {
  brightnessStops,
  gradientOf,
  hueStops,
  saturationStops,
} from "./range-stops";

const part = fc.double({ min: 0, max: 1, noNaN: true });
const bounds = fc
  .tuple(part, part)
  .map(([a, b]) => [Math.min(a, b), Math.max(a, b)] as const);
const ranges = fc
  .record({
    hue: part,
    hueWidth: part,
    saturation: bounds,
    brightness: bounds,
    softness: part,
    inverted: fc.boolean(),
  })
  .map(({ saturation, brightness, ...range }) => ({
    ...everyColor,
    ...range,
    saturationLow: saturation[0],
    saturationHigh: saturation[1],
    brightnessLow: brightness[0],
    brightnessHigh: brightness[1],
  }));
const strips = fc.constantFrom(hueStops, saturationStops, brightnessStops);

it("shows colors, each taken by a part of it", async () => {
  await fc.assert(
    fc.property(strips, ranges, (stopsOf, range) => {
      for (const { color, weight } of stopsOf(range)) {
        for (const value of [...color, weight]) {
          expect(value).toBeGreaterThanOrEqual(0);
          expect(value).toBeLessThanOrEqual(1);
        }
      }
    }),
  );
});

it("takes the rest once it is turned around", async () => {
  await fc.assert(
    fc.property(strips, ranges, (stopsOf, range) => {
      const other = stopsOf({ ...range, inverted: !range.inverted });
      for (const [i, { color, weight }] of stopsOf(range).entries()) {
        expect(other[i]!.color).toEqual(color);
        expect(other[i]!.weight + weight).toBeCloseTo(1, 6);
      }
    }),
  );
});

it("draws one color of the page for each", async () => {
  await fc.assert(
    fc.property(strips, ranges, (stopsOf, range) => {
      const stops = stopsOf(range);
      const drawn = gradientOf(stops, ({ weight }) => weight);
      expect(drawn.match(/rgb\(\d+ \d+ \d+ \/ [01]\.\d{3}\)/g)).toHaveLength(
        stops.length,
      );
    }),
  );
});
