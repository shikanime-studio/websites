import type { Color } from "../../testings/color";
import * as fc from "fast-check";
import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { anyColor } from "../../testings/plugin";
import { luma } from "../color-math";
import { cellOf, shrink, widen } from "./cell-maps";
import {
  alikeness,
  applySkin,
  blur,
  describeShape,
  findTone,
  finish,
  shapeOf,
} from "./skin";

/** Smoothing, even tone, less shine and softer lines. */
type Strength = readonly [number, number, number, number];

const vec = (color: Color) => d.vec3f(...color);
const bright = (color: Color) => luma(vec(color));
const amount = fc.double({ min: 0, max: 1, noNaN: true });
const settings = fc.tuple(amount, amount, amount, amount);
const area = fc.array(anyColor, { minLength: 1, maxLength: 12 });

const shapeIn = (colors: readonly Color[]) =>
  shapeOf(
    colors
      .reduce((sum, color) => sum.add(cellOf(vec(color))), d.vec4f(0))
      .div(colors.length),
  );

const apply = (
  color: Color,
  cell: Color,
  around: readonly Color[],
  tone: Color,
  by: Strength,
) => [
  ...applySkin(
    vec(color),
    vec(cell),
    shapeIn(around),
    vec(tone),
    d.vec4f(...by),
  ),
];

describe("applySkin", () => {
  it("changes nothing at zero, and nothing where the skin is even", async () => {
    await fc.assert(
      fc.property(
        ...[anyColor, anyColor, area, anyColor, settings],
        (color, cell, around, tone, by) => {
          const cases = [
            apply(color, cell, around, tone, [0, 0, 0, 0]),
            // Pores may be there, and stay.
            apply(
              color,
              cell,
              [cell],
              cell,
              bright(cell) < 0.06 ? [0, 0, 0, 0] : by,
            ),
          ];
          for (const after of cases) {
            after.forEach((value, i) => {
              expect(value).toBeCloseTo(color[i]!, 4);
            });
          }
        },
      ),
    );
  });

  it("keeps what is finer than a cell, whatever else it does", async () => {
    await fc.assert(
      fc.property(
        ...[anyColor, anyColor, anyColor, area, anyColor, settings],
        (one, other, cell, around, tone, by) => {
          const a = apply(one, cell, around, tone, by);
          const b = apply(other, cell, around, tone, by);
          a.forEach((value, i) => {
            expect(value - b[i]!).toBeCloseTo(one[i]! - other[i]!, 4);
          });
        },
      ),
    );
  });

  it("brings a blotch towards what is around it, never past it", async () => {
    await fc.assert(
      fc.property(area, amount, (around, smooth) => {
        const [cell] = around as unknown as [Color];
        const shape = shapeIn(around);
        const base = shape.x * bright(cell) + shape.y;
        const after = apply(cell, cell, around, cell, [smooth, 0, 0, 0]);
        const now = luma(d.vec3f(after[0]!, after[1]!, after[2]!));
        const [low, high] = [bright(cell), base].sort((a, b) => a - b);
        expect(now).toBeGreaterThan(low! - 1e-4);
        expect(now).toBeLessThan(high! + 1e-4);
      }),
    );
  });

  it("evens out a tint without a change in brightness", async () => {
    await fc.assert(
      fc.property(anyColor, anyColor, amount, (cell, tone, even) => {
        const after = apply(cell, cell, [cell], tone, [0, even, 0, 0]);
        const now = d.vec3f(after[0]!, after[1]!, after[2]!);
        expect(luma(now)).toBeCloseTo(bright(cell), 4);
      }),
    );
  });

  it("only darkens for less shine, and not below the skin around", async () => {
    await fc.assert(
      fc.property(anyColor, anyColor, amount, (cell, tone, shine) => {
        const after = apply(cell, cell, [cell], tone, [0, 0, shine, 0]);
        const now = luma(d.vec3f(after[0]!, after[1]!, after[2]!));
        expect(now).toBeLessThan(bright(cell) + 1e-4);
        expect(now).toBeGreaterThan(
          Math.min(bright(cell), bright(tone)) - 1e-4,
        );
      }),
    );
  });
});

describe("softer lines", () => {
  it("only lightens, and not past the skin around", async () => {
    await fc.assert(
      fc.property(area, amount, amount, (around, smooth, lines) => {
        const [cell] = around;
        if (!cell) return;
        const mean =
          around.reduce((sum, color) => sum + bright(color), 0) / around.length;
        const [before, after] = [0, lines].map((by) => {
          const now = apply(cell, cell, around, cell, [smooth, 0, 0, by]);
          return luma(d.vec3f(now[0]!, now[1]!, now[2]!));
        });
        expect(after!).toBeGreaterThan(before! - 1e-4);
        expect(after!).toBeLessThan(Math.max(before!, mean) + 1e-3);
      }),
    );
  });
});

describe("alikeness", () => {
  it("is the most for the same color, and the same both ways", async () => {
    await fc.assert(
      fc.property(anyColor, anyColor, (a, b) => {
        expect(alikeness(vec(a), vec(a))).toBeCloseTo(1, 5);
        const there = alikeness(vec(a), vec(b));
        expect(there).toBeCloseTo(alikeness(vec(b), vec(a)), 5);
        expect(there).toBeLessThanOrEqual(1);
      }),
    );
  });
});

describe("the passes", () => {
  it("compile to shaders", () => {
    const passes = { shrink, describeShape, blur, widen, findTone, finish };
    const wgsl = tgpu.resolve(Object.values(passes));
    for (const name of Object.keys(passes)) {
      expect(wgsl).toContain(`fn ${name}`);
    }
  });
});
