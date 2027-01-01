import { luma } from "@shikanime-studio/images/color-math";
import { anyColor, anyLevel } from "@shikanime-studio/images/testings/plugin";
import * as fc from "fast-check";
import { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { applyColor } from "../src/testings/drawing";
import color from "./color";

const unit = fc.double({ min: -1, max: 1, noNaN: true });
const lumaOf = (rgb: readonly [number, number, number]) =>
  luma(d.vec3f(...rgb));

describe("color", () => {
  it("takes all color out at -1, and only then", async () => {
    await fc.assert(
      fc.property(anyColor, (rgb) => {
        const [r, g, b] = applyColor(color, { saturation: -1 }, rgb);
        expect(r).toBeCloseTo(lumaOf(rgb), 5);
        expect(g).toBeCloseTo(r, 5);
        expect(b).toBeCloseTo(r, 5);
      }),
    );
  });

  it("keeps the brightness when it changes how strong colors are", async () => {
    await fc.assert(
      fc.property(anyColor, unit, unit, (rgb, saturation, vibrance) => {
        const changed = applyColor(color, { saturation, vibrance }, rgb);
        expect(lumaOf(changed)).toBeCloseTo(lumaOf(rgb), 4);
      }),
    );
  });

  it("leaves grays gray, whatever the hue and strength", async () => {
    await fc.assert(
      fc.property(anyLevel, unit, unit, (level, saturation, turn) => {
        const params = { saturation, vibrance: saturation, hue: turn / 2 };
        for (const value of applyColor(color, params, [level, level, level])) {
          expect(value).toBeCloseTo(level, 4);
        }
      }),
    );
  });

  it("trades blue for red when warmer, and green for magenta with tint", async () => {
    const more = fc.double({ min: 0.01, max: 1, noNaN: true });
    const visible = fc.double({ min: 0.1, max: 1, noNaN: true });
    await fc.assert(
      fc.property(visible, more, (level, by) => {
        const gray = [level, level, level] as const;
        const warm = applyColor(color, { temperature: by }, gray);
        expect(warm[0]).toBeGreaterThan(level);
        expect(warm[2]).toBeLessThan(level);
        const tinted = applyColor(color, { tint: by }, gray);
        expect(tinted[1]).toBeLessThan(level);
        expect(tinted[0]).toBeCloseTo(level, 5);
      }),
    );
  });
});
