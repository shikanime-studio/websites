import { hueColor, luma } from "@shikanime-studio/images/color-math";
import { anyColor, anyLevel } from "@shikanime-studio/images/testings/plugin";
import * as fc from "fast-check";
import { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { applyColor } from "../src/testings/drawing";
import colorTone from "./color-tone";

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
        const toned = applyColor(colorTone, params, rgb);
        expect(luma(d.vec3f(...toned))).toBeCloseTo(luma(d.vec3f(...rgb)), 4);
      }),
    );
  });

  it("adds, to a gray, the hue it was given", async () => {
    await fc.assert(
      fc.property(anyLevel, anyLevel, (level, hue) => {
        const gray = [level, level, level] as const;
        const params = { midtonesHue: hue, midtonesAmount: 1 };
        const toned = applyColor(colorTone, params, gray);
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
        for (const value of applyColor(colorTone, dark, [1, 1, 1])) {
          expect(value).toBeCloseTo(1, 5);
        }
        for (const value of applyColor(colorTone, bright, [0, 0, 0])) {
          expect(value).toBeCloseTo(0, 5);
        }
      }),
    );
  });

  it("is as it was before wheels could be moved", async () => {
    await fc.assert(
      fc.property(anyColor, settings, (rgb, params) => {
        const tone = luma(d.vec3f(...rgb));
        const shares = {
          shadows: (1 - tone) ** 2,
          midtones: 2 * tone * (1 - tone),
          highlights: tone ** 2,
        };
        const expected = Object.entries(shares).reduce(
          (color, [zone, share]) => {
            const hue = params[`${zone}Hue` as keyof typeof params];
            const amount = params[`${zone}Amount` as keyof typeof params];
            const gray = d.vec3f(luma(hueColor(hue)));
            const tint = hueColor(hue).sub(gray);
            return color.add(tint.mul(amount * share * 0.3));
          },
          d.vec3f(...rgb),
        );
        applyColor(colorTone, params, rgb).forEach((value, i) =>
          expect(value).toBeCloseTo(expected[i]!, 4),
        );
      }),
    );
  });

  const zone = fc.constantFrom(
    ...["shadows", "midtones", "highlights"],
    ...["tone1", "tone2", "tone3", "tone4"],
  );

  it("does nothing by a wheel that is not there", async () => {
    await fc.assert(
      fc.property(anyColor, zone, anyLevel, (rgb, id, hue) => {
        const params = { [`${id}Hue`]: hue, [`${id}Amount`]: 1 };
        const gone = { ...params, [`${id}At`]: -1 };
        applyColor(colorTone, gone, rgb).forEach((value, i) =>
          expect(value).toBeCloseTo(rgb[i]!, 5),
        );
      }),
    );
  });

  it("tints most where the wheel was moved to", async () => {
    const inside = fc.double({ min: 0.05, max: 0.95, noNaN: true });
    const strengthAt = (id: string, hue: number, at: number, tone: number) => {
      const params = {
        [`${id}Hue`]: hue,
        [`${id}Amount`]: 1,
        [`${id}At`]: at,
      };
      const toned = applyColor(colorTone, params, [tone, tone, tone]);
      return Math.max(...toned) - Math.min(...toned);
    };
    await fc.assert(
      fc.property(zone, anyLevel, inside, anyLevel, (id, hue, at, tone) => {
        const there = strengthAt(id, hue, at, at);
        expect(there).toBeGreaterThan(0.1);
        expect(strengthAt(id, hue, at, tone)).toBeLessThan(there + 1e-4);
      }),
    );
  });
});
