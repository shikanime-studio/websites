import * as fc from "fast-check";
import { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { anyColor, anyLevel, applyPlugin } from "../../testings/plugin";
import { hueColor, luma } from "../color-math";
import { colorTone } from "./color-tone";

const settings = fc.record({
  shadowsHue: anyLevel,
  shadowsAmount: anyLevel,
  midtonesHue: anyLevel,
  midtonesAmount: anyLevel,
  highlightsHue: anyLevel,
  highlightsAmount: anyLevel,
});

describe("colorTone", () => {
  it("never changes how bright a color is", async () => {
    await fc.assert(
      fc.property(anyColor, settings, (rgb, params) => {
        const toned = applyPlugin(colorTone, params, rgb);
        expect(luma(d.vec3f(...toned))).toBeCloseTo(luma(d.vec3f(...rgb)), 4);
      }),
    );
  });

  it("adds, to a gray, the hue it was given", async () => {
    await fc.assert(
      fc.property(anyLevel, anyLevel, (level, hue) => {
        const gray = [level, level, level] as const;
        const params = { midtonesHue: hue, midtonesAmount: 1 };
        const toned = applyPlugin(colorTone, params, gray);
        const pure = [...hueColor(hue)];
        const strength = Math.max(...toned) - Math.min(...toned);
        // The channels end up in the order, and proportion, of the hue.
        toned.forEach((value, i) => {
          const expected = Math.min(...toned) + pure[i]! * strength;
          expect(value).toBeCloseTo(expected, 4);
        });
      }),
    );
  });

  it("does not tint white with shadows, nor black with highlights", async () => {
    await fc.assert(
      fc.property(anyLevel, (hue) => {
        const dark = { shadowsHue: hue, shadowsAmount: 1 };
        const bright = { highlightsHue: hue, highlightsAmount: 1 };
        for (const value of applyPlugin(colorTone, dark, [1, 1, 1])) {
          expect(value).toBeCloseTo(1, 5);
        }
        for (const value of applyPlugin(colorTone, bright, [0, 0, 0])) {
          expect(value).toBeCloseTo(0, 5);
        }
      }),
    );
  });
});
