import * as fc from "fast-check";
import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { anyColor, anyLevel } from "../../testings/plugin";
import { luma } from "../color-math";
import {
  applyPresence,
  coefficientsOf,
  describeArea,
  finish,
  shrink,
  smooth,
  statsOf,
} from "./presence";

type Color = readonly [number, number, number];
const vec = (color: Color) => d.vec3f(...color);

/** What an area with these colors is described by. */
function areaOf(colors: readonly Color[]) {
  const sum = colors.reduce(
    (total, color) => total.add(statsOf(vec(color))),
    d.vec4f(0),
  );
  return coefficientsOf(sum.div(colors.length));
}
const area = fc.array(anyColor, { minLength: 1, maxLength: 12 });
const strength = fc.double({ min: -1, max: 1, noNaN: true });
const some = fc.double({ min: 0.1, max: 1, noNaN: true });

const apply = (
  color: Color,
  around: d.v4f,
  clarity: number,
  dehaze: number,
) => [...applyPresence(vec(color), around, d.vec2f(clarity, dehaze))];

describe("clarity", () => {
  it("leaves a flat area alone", async () => {
    await fc.assert(
      fc.property(anyColor, strength, (color, clarity) => {
        apply(color, areaOf([color]), clarity, 0).forEach((value, i) => {
          expect(value).toBeCloseTo(color[i]!, 4);
        });
      }),
    );
  });

  it("moves a color away from its area, or towards it, and adds no tint", async () => {
    await fc.assert(
      fc.property(area, some, fc.boolean(), (colors, by, isUp) => {
        const [color] = colors as unknown as [Color];
        const around = areaOf(colors);
        const base = around.x * luma(vec(color)) + around.z;
        const after = apply(color, around, isUp ? by : -by, 0);
        const moved = after.map((value, i) => value - color[i]!);
        // All channels by the same.
        expect(Math.max(...moved) - Math.min(...moved)).toBeLessThan(1e-5);
        const away = Math.sign(luma(vec(color)) - base) * (isUp ? 1 : -1);
        expect(moved[0]! * away).toBeGreaterThan(-1e-5);
      }),
    );
  });
});

describe("dehaze", () => {
  it("takes out haze that lies over everything, and keeps white white", async () => {
    // Clear colors, each with a channel at 0, seen through the same haze.
    const clear = fc
      .tuple(anyLevel, anyLevel, fc.nat(2))
      .map(([a, b, dark]): Color => {
        const color = [a, b];
        color.splice(dark, 0, 0);
        return color as unknown as Color;
      });
    const haze = fc.double({ min: 0.05, max: 0.9, noNaN: true });
    await fc.assert(
      fc.property(
        fc.array(clear, { minLength: 1, maxLength: 9 }),
        ...[haze, some],
        (colors, thick, by) => {
          const hazy = colors.map(
            (color) =>
              color.map((v) => v * (1 - thick) + thick) as never as Color,
          );
          const around = areaOf(hazy);
          // As if there had been this much less.
          const removed = by * 0.8 * thick;
          const left = (thick - removed) / (1 - removed);
          apply(hazy[0]!, around, 0, by).forEach((value, i) => {
            const expected = colors[0]![i]! * (1 - left) + left;
            expect(value).toBeCloseTo(expected, 3);
          });
          apply([1, 1, 1], around, 0, by).forEach((value) => {
            expect(value).toBeCloseTo(1, 4);
          });
        },
      ),
    );
  });

  it("never makes a color negative, and adds haze the other way", async () => {
    await fc.assert(
      fc.property(area, some, (colors, by) => {
        const [color] = colors as unknown as [Color];
        const around = areaOf(colors);
        for (const value of apply(color, around, 0, by)) {
          expect(value).toBeGreaterThanOrEqual(0);
        }
        const range = (c: readonly number[]) => Math.max(...c) - Math.min(...c);
        const hazier = apply(color, around, 0, -by);
        expect(range(hazier)).toBeLessThanOrEqual(range(color) + 1e-6);
        expect(Math.min(...hazier)).toBeGreaterThan(0);
      }),
    );
  });
});

describe("the passes", () => {
  it("compile to shaders", () => {
    const wgsl = tgpu.resolve([shrink, describeArea, smooth, finish]);
    for (const name of ["shrink", "describeArea", "smooth", "finish"]) {
      expect(wgsl).toContain(`fn ${name}`);
    }
  });
});
