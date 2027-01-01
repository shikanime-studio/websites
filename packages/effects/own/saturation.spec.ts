import {
  hueRgb,
  luma,
  measureColor,
} from "@shikanime-studio/images/color-math";
import { curvesAsParams } from "@shikanime-studio/images/effect-curves";
import { anyColor, anyLevel } from "@shikanime-studio/images/testings/plugin";
import * as fc from "fast-check";
import { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { applyColor } from "../src/testings/drawing";
import saturation from "./saturation";

const by = fc.double({ min: -1, max: 1, noNaN: true });
type Rgb = readonly [number, number, number];
const lumaOf = (rgb: Rgb) => luma(d.vec3f(...rgb));

const params = {
  ...saturation.sliders,
  ...curvesAsParams(saturation.curves ?? {}),
};
const knobs = (prefix: string) =>
  Object.keys(params).filter((key) => key.startsWith(prefix));
const settings = (prefix: string) =>
  fc.record(Object.fromEntries(knobs(prefix).map((key) => [key, by])));

describe("saturation", () => {
  it("never changes a gray by its saturation", async () => {
    await fc.assert(
      fc.property(anyLevel, settings("by"), (level, params) => {
        for (const value of applyColor(saturation, params, [
          level,
          level,
          level,
        ])) {
          expect(value).toBeCloseTo(level, 5);
        }
      }),
    );
  });

  it("keeps the brightness unless asked to change it", async () => {
    await fc.assert(
      fc.property(anyColor, settings("by"), (color, params) => {
        expect(lumaOf(applyColor(saturation, params, color))).toBeCloseTo(
          lumaOf(color),
          4,
        );
      }),
    );
  });

  it("does what the slider says to a color at its point", async () => {
    const names = ["Grays", "Muted", "Medium", "Strong", "Pure"] as const;
    await fc.assert(
      fc.property(
        anyLevel,
        fc.integer({ min: 1, max: 4 }),
        by,
        (hue, i, amount) => {
          // Black and a pure hue, mixed: as strong as its share of the hue.
          const color = hueRgb(hue).map((v) => (v * i) / 4) as unknown as Rgb;
          const stronger = applyColor(
            saturation,
            { [`byStrength${names[i]}`]: amount },
            color,
          );
          expect(measureColor(stronger).chroma).toBeCloseTo(
            (i / 4) * (1 + amount),
            4,
          );
          const lighter = applyColor(
            saturation,
            { [`light${names[i]}`]: amount },
            color,
          );
          lighter.forEach((value, c) => {
            expect(value).toBeCloseTo(color[c]! * (1 + amount / 2), 4);
          });
        },
      ),
    );
  });

  it("leaves the other half of the tones alone", async () => {
    await fc.assert(
      fc.property(anyColor, by, (color, amount) => {
        const isDark = lumaOf(color) < 0.5;
        const params = { [isDark ? "byLightWhites" : "byLightBlacks"]: amount };
        applyColor(saturation, params, color).forEach((value, i) => {
          expect(value).toBeCloseTo(color[i]!, 4);
        });
      }),
    );
  });
});
