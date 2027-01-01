import type { Color } from "../../testings/color";
import * as fc from "fast-check";
import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { anyColor } from "../../testings/plugin";
import { luma } from "../color-math";
import { shrink, tintOf, widen } from "./cell-maps";
import { applyFabric, findFabric, finishFabric, sameFabric } from "./fabric";

const vec = (color: Color) => d.vec3f(...color);
const amount = fc.double({ min: 0, max: 1, noNaN: true });
const gap = (a: d.v3f, b: d.v3f) => Math.hypot(...a.sub(b));
const tintGap = (a: d.v3f, b: d.v3f) => gap(tintOf(a), tintOf(b));

describe("applyFabric", () => {
  it("changes nothing at zero, and nothing where the fabric is even", async () => {
    await fc.assert(
      fc.property(
        ...[anyColor, anyColor, anyColor, amount, amount],
        (color, cell, tone, creases, moire) => {
          const [own, even] = [vec(color), vec(cell)];
          expect(
            gap(applyFabric(own, even, vec(tone), 0, 0), own),
          ).toBeLessThan(1e-4);
          // The weave may be there, and stays.
          expect(
            gap(applyFabric(own, even, even, creases, 0), own),
          ).toBeLessThan(1e-4);
          expect(
            gap(applyFabric(even, even, even, creases, moire), even),
          ).toBeLessThan(luma(even) < 0.06 ? 0.1 : 1e-4);
        },
      ),
    );
  });

  it("brings a crease towards the fabric around it, never past it", async () => {
    await fc.assert(
      fc.property(anyColor, anyColor, amount, (cell, tone, creases) => {
        const now = luma(
          applyFabric(vec(cell), vec(cell), vec(tone), creases, 0),
        );
        const [low, high] = [luma(vec(cell)), luma(vec(tone))].sort(
          (a, b) => a - b,
        );
        expect(now).toBeGreaterThan(low! - 1e-4);
        expect(now).toBeLessThan(high! + 1e-4);
      }),
    );
  });

  it("gives back the color of the fabric, and keeps how bright it is", async () => {
    const level = fc.double({ min: 0.2, max: 0.8, noNaN: true });
    const shift = fc.double({ min: -0.06, max: 0.06, noNaN: true });
    await fc.assert(
      fc.property(
        ...[level, fc.tuple(shift, shift, shift), amount],
        (bright, [r, g, b], moire) => {
          const fabric = d.vec3f(bright);
          const wrong = fabric.add(d.vec3f(r, g, b));
          const now = applyFabric(wrong, wrong, fabric, 0, moire);
          expect(luma(now)).toBeCloseTo(luma(wrong), 4);
          expect(tintGap(now, fabric)).toBeLessThan(
            tintGap(wrong, fabric) + 1e-5,
          );
          const all = applyFabric(wrong, wrong, fabric, 0, 1);
          expect(tintGap(all, fabric)).toBeLessThan(
            tintGap(wrong, fabric) * 0.5 + 1e-5,
          );
        },
      ),
    );
  });

  it("leaves what was dyed or printed in a strong color", async () => {
    await fc.assert(
      fc.property(anyColor, anyColor, amount, (print, tone, moire) => {
        fc.pre(tintGap(vec(print), vec(tone).mul(1.5)) > 0.6);
        fc.pre(tintGap(vec(print), d.vec3f(0)) > 0.6);
        const now = applyFabric(vec(print), vec(tone), vec(tone), 0, moire);
        expect(gap(now, vec(print))).toBeLessThan(0.02);
      }),
    );
  });
});

describe("sameFabric", () => {
  it("is the most for the same color, and the same both ways", async () => {
    await fc.assert(
      fc.property(anyColor, anyColor, (a, b) => {
        expect(sameFabric(vec(a), vec(a))).toBeCloseTo(1, 5);
        const there = sameFabric(vec(a), vec(b));
        expect(there).toBeCloseTo(sameFabric(vec(b), vec(a)), 5);
        expect(there).toBeLessThanOrEqual(1);
      }),
    );
  });
});

describe("the passes", () => {
  it("compile to shaders", () => {
    const passes = { shrink, widen, findFabric, finishFabric };
    const wgsl = tgpu.resolve(Object.values(passes));
    for (const name of Object.keys(passes)) {
      expect(wgsl).toContain(`fn ${name}`);
    }
  });
});
