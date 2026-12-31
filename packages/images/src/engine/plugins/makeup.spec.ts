import type { Rgb } from "../color-math";
import * as fc from "fast-check";
import { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { anyColor, applyPlugin } from "../../testings/plugin";
import { hueRgb, luma, measureColor } from "../color-math";
import { makeup, painted } from "./makeup";

const amount = fc.double({ min: 0, max: 1, noNaN: true });
const settings = fc.record({
  ...{ amount, hue: amount, richness: amount, depth: amount },
});
const lumaOf = (color: Rgb) => luma(d.vec3f(...color));

describe("makeup", () => {
  it("does nothing without an amount, whatever its color", async () => {
    await fc.assert(
      fc.property(anyColor, settings, (color, params) => {
        applyPlugin(makeup, { ...params, amount: 0 }, color).forEach(
          (value, i) => expect(value).toBeCloseTo(color[i]!, 5),
        );
      }),
    );
  });

  it("keeps the light and shade of what is under it", async () => {
    await fc.assert(
      fc.property(anyColor, anyColor, settings, (one, other, params) => {
        const [a, b] = [one, other].map((color) =>
          lumaOf(applyPlugin(makeup, params, color)),
        ) as [number, number];
        const wasLighter = lumaOf(one) > lumaOf(other);
        const [light, dark] = wasLighter ? [a, b] : [b, a];
        expect(light).toBeGreaterThan(dark - 1e-4);
        // Without depth it is as bright as it was.
        const flat = applyPlugin(makeup, { ...params, depth: 0 }, one);
        expect(lumaOf(flat)).toBeCloseTo(lumaOf(one), 3);
      }),
    );
  });

  it("gives its own hue, in a range that a screen can show", async () => {
    await fc.assert(
      fc.property(
        anyColor,
        amount,
        amount,
        amount,
        (color, turn, richness, depth) => {
          const { x, y, z } = painted(d.vec3f(...color), turn, richness, depth);
          const after = [x, y, z] as const;
          for (const value of after) {
            expect(value).toBeGreaterThan(-1e-4);
            expect(value).toBeLessThan(1 + 1e-4);
          }
          const { hue, chroma } = measureColor(after);
          if (chroma < 0.05) return;
          const wanted = measureColor(hueRgb(turn)).hue;
          const apart = Math.abs(hue - wanted);
          expect(Math.min(apart, 1 - apart)).toBeLessThan(0.01);
        },
      ),
    );
  });
});
