import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { drawPicture } from "../../testings/picture";
import { sharpnessOf, Stretch, wholeOf } from "./sharpness";

const Side = Stretch * 4;

/** Bars that go from dark to bright within so many pixels. */
const bars = (soft: number, dark: number, bright: number, isDown = false) =>
  drawPicture(Side, Side, (x, y) => {
    const at = (isDown ? y : x) % Stretch;
    const half = Stretch / 2;
    const part = Math.max(0, Math.min(1, (at - half) / soft + 0.5));
    const level = dark + (bright - dark) * part;
    return [level, level, level];
  });

const contrast = fc
  .tuple(fc.nat(80), fc.integer({ min: 160, max: 255 }))
  .map(([dark, bright]) => ({ dark, bright }));

describe("sharpnessOf", () => {
  it("is less the more pixels an edge takes, and never what light does", async () => {
    const soft = fc.integer({ min: 2, max: 12 });
    await fc.assert(
      fc.property(soft, soft, contrast, contrast, (a, b, one, other) => {
        const first = sharpnessOf(bars(a, one.dark, one.bright))!;
        const second = sharpnessOf(bars(b, other.dark, other.bright))!;
        expect(first).toBeCloseTo(1 / a, 1);
        if (a + 1 < b) expect(first).toBeGreaterThan(second);
      }),
      { numRuns: 40 },
    );
  });

  it("goes by the worse direction, as a camera that moves blurs one", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 4, max: 12 }), contrast, (soft, light) => {
        const across = bars(soft, light.dark, light.bright);
        const down = bars(1, light.dark, light.bright, true);
        const both = drawPicture(Side, Side, (x, y) => {
          const at = (y * Side + x) * 4;
          const level = (across.data[at]! + down.data[at]!) / 2;
          return [level, level, level];
        });
        expect(sharpnessOf(both)).toBeLessThan(sharpnessOf(down)!);
      }),
      { numRuns: 40 },
    );
  });

  it("says nothing of what has no edges, or is too small", async () => {
    const level = fc.nat(255);
    const side = fc.integer({ min: 1, max: Side });
    await fc.assert(
      fc.property(level, side, side, (value, width, height) => {
        const even = drawPicture(width, height, () => [value, value, value]);
        expect(sharpnessOf(even)).toBeNull();
        const small = { ...wholeOf(even), right: 0 };
        expect(sharpnessOf(even, small)).toBeNull();
      }),
      { numRuns: 40 },
    );
  });
});
