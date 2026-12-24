import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyColor, applyPlugin } from "../plugin-fixture";
import { curve, CurveKnots, curveThrough } from "./curve";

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
