import type { Rgb } from "../color-math";
import * as fc from "fast-check";
import { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { anyColor, applyPlugin } from "../../testings/plugin";
import { hueRgb, luma, measureColor } from "../color-math";
import { bleached, recolor } from "./recolor";

const part = fc.double({ min: 0, max: 1, noNaN: true });
const lightness = fc.double({ min: -1, max: 1, noNaN: true });
const settings = fc.record({
  ...{ amount: part, hue: part, richness: part, lightness },
});
const lumaOf = (color: Rgb) => luma(d.vec3f(...color));

describe("recolor", () => {
  it("does nothing as it is, whatever its color", async () => {
    await fc.assert(
      fc.property(anyColor, settings, (color, params) => {
        const off = { ...params, amount: 0, lightness: 0 };
        applyPlugin(recolor, off, color).forEach((value, i) =>
          expect(value).toBeCloseTo(color[i]!, 5),
        );
      }),
    );
  });

  it("keeps what was lighter lighter, so folds and strands stay", async () => {
    await fc.assert(
      fc.property(anyColor, anyColor, settings, (one, other, params) => {
        const [a, b] = [one, other].map((color) =>
          lumaOf(applyPlugin(recolor, params, color)),
        ) as [number, number];
        const [light, dark] = lumaOf(one) > lumaOf(other) ? [a, b] : [b, a];
        expect(light).toBeGreaterThan(dark - 1e-4);
      }),
    );
  });

  it("is as light as it is told, whatever the new color", async () => {
    await fc.assert(
      fc.property(anyColor, settings, (color, params) => {
        expect(lumaOf(applyPlugin(recolor, params, color))).toBeCloseTo(
          bleached(lumaOf(color), params.lightness),
          3,
        );
      }),
    );
  });

  it("goes from dark to light with its slider, and stays on screen", async () => {
    await fc.assert(
      fc.property(part, lightness, lightness, (bright, one, other) => {
        const [less, more] = [Math.min(one, other), Math.max(one, other)];
        const [dark, light] = [bleached(bright, less), bleached(bright, more)];
        expect(dark).toBeLessThanOrEqual(light + 1e-6);
        expect(dark).toBeGreaterThanOrEqual(0);
        expect(light).toBeLessThanOrEqual(1 + 1e-6);
      }),
    );
  });

  it("gives a place all of the new hue", async () => {
    await fc.assert(
      fc.property(anyColor, settings, (color, params) => {
        const all = { ...params, amount: 1 };
        const after = applyPlugin(recolor, all, color);
        const { hue, chroma } = measureColor(after);
        fc.pre(chroma >= 0.05);
        const apart = Math.abs(hue - measureColor(hueRgb(params.hue)).hue);
        expect(Math.min(apart, 1 - apart)).toBeLessThan(0.01);
      }),
    );
  });
});
