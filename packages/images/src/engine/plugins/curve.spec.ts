import type { CurveControl } from "../plugin";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyColor, applyPlugin } from "../plugin-fixture";
import { controlCurveAt, curve, CurveKnots, curveThrough } from "./curve";

const level = fc.double({ min: 0, max: 1, noNaN: true });
const heights = fc.tuple(level, level, level, level, level);
type Heights = typeof heights extends fc.Arbitrary<infer A> ? A : never;

const at = curveThrough;

describe("curveThrough", () => {
  it("goes through every point", async () => {
    await fc.assert(
      fc.property(heights, (points) => {
        points.forEach((height, i) => {
          expect(at(points, i / 4)).toBeCloseTo(height, 5);
        });
      }),
    );
  });

  it("stays between the two points around it", async () => {
    await fc.assert(
      fc.property(heights, level, (points, x) => {
        const i = Math.min(Math.floor(x * 4), 3);
        const pair = [points[i]!, points[i + 1]!];
        expect(at(points, x)).toBeGreaterThanOrEqual(Math.min(...pair) - 1e-6);
        expect(at(points, x)).toBeLessThanOrEqual(Math.max(...pair) + 1e-6);
      }),
    );
  });

  it("never turns back when its points do not", async () => {
    await fc.assert(
      fc.property(heights, level, level, (points, a, b) => {
        const rising = [...points].sort((p, q) => p - q) as Heights;
        const [low, high] = [Math.min(a, b), Math.max(a, b)];
        expect(at(rising, high)).toBeGreaterThanOrEqual(at(rising, low) - 1e-6);
      }),
    );
  });

  it("has no jumps, also past its ends", async () => {
    const wide = fc.double({ min: -1, max: 3, noNaN: true });
    await fc.assert(
      fc.property(heights, wide, (points, x) => {
        expect(Math.abs(at(points, x + 1e-4) - at(points, x))).toBeLessThan(
          0.002,
        );
      }),
    );
  });
});

describe("controlCurveAt", () => {
  /** A curve by any two or more places, with a value for each. */
  const drawn = fc
    .uniqueArray(fc.integer({ min: 0, max: 99 }), {
      minLength: 2,
      maxLength: 8,
    })
    .chain((places) => {
      const sorted = [...places].sort((a, b) => a - b);
      return fc.record({
        points: fc.constant(
          sorted.map((at) => ({ param: `p${at}`, at: at / 100 })),
        ),
        values: fc.array(level, {
          minLength: sorted.length,
          maxLength: sorted.length,
        }),
        axis: fc.constantFrom("hue" as const, "tone" as const),
      });
    });

  it("goes through its points, and stays between them", async () => {
    await fc.assert(
      fc.property(drawn, level, ({ points, values, axis }, x) => {
        const control: CurveControl = {
          ...{ kind: "curve", label: "", from: "level", through: "linear" },
          ...{ axis, points },
        };
        points.forEach(({ at }, i) => {
          expect(controlCurveAt(control, values, at)).toBeCloseTo(
            values[i]!,
            6,
          );
        });
        const value = controlCurveAt(control, values, x);
        expect(value).toBeGreaterThanOrEqual(Math.min(...values) - 1e-6);
        expect(value).toBeLessThanOrEqual(Math.max(...values) + 1e-6);
        if (axis === "hue") {
          expect(controlCurveAt(control, values, 0)).toBeCloseTo(
            controlCurveAt(control, values, 1),
            6,
          );
        }
      }),
    );
  });

  it("is what the module does to a tone", async () => {
    const offsets = fc.array(fc.double({ min: -0.5, max: 0.5, noNaN: true }), {
      minLength: 5,
      maxLength: 5,
    });
    const control = curve.controls![0] as CurveControl;
    await fc.assert(
      fc.property(offsets, level, (by, tone) => {
        const params = Object.fromEntries(
          control.points.map(({ param }, i) => [param, by[i]!]),
        );
        const [bent] = applyPlugin(curve, params, [tone, tone, tone]);
        expect(bent).toBeCloseTo(controlCurveAt(control, by, tone), 4);
      }),
    );
  });
});

describe("curve", () => {
  const offset = fc.double({ min: -0.25, max: 0.25, noNaN: true });

  it("moves a tone at a point by what its slider says", async () => {
    await fc.assert(
      fc.property(fc.nat(4), offset, (i, by) => {
        const tone = i / 4;
        const params = { [`all${CurveKnots[i]}`]: by };
        const expected = Math.min(1, Math.max(0, tone + by));
        for (const value of applyPlugin(curve, params, [tone, tone, tone])) {
          expect(value).toBeCloseTo(expected, 5);
        }
      }),
    );
  });

  it("bends one primary without touching the others", async () => {
    await fc.assert(
      fc.property(
        anyColor,
        fc.constantFrom("red", "green", "blue"),
        fc.constantFrom(...CurveKnots),
        offset,
        (color, channel, knot, by) => {
          const params = { [`${channel}${knot}`]: by };
          const bent = applyPlugin(curve, params, color);
          ["red", "green", "blue"].forEach((other, i) => {
            if (other !== channel) expect(bent[i]).toBeCloseTo(color[i]!, 5);
          });
        },
      ),
    );
  });
});
