import type { PointsControl } from "@shikanime-studio/images";
import { curve, paramValues, toneCurveOf } from "@shikanime-studio/images";
import * as Num from "effect/Number";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Apart } from "./plot-points";
import { toneCurve } from "./tone-points";

/** What all curves do is in `plot-points.spec.ts`. */

const controls = (curve.controls ?? []).filter(
  (control): control is PointsControl => control.kind === "points",
);
const defaults = paramValues(curve, {});
const inside = fc
  .integer({ min: Apart * 100, max: 100 - Apart * 100 })
  .map((value) => value / 100);
const height = fc.integer({ min: 0, max: 100 }).map((value) => value / 100);
// Evenly drawn: most doubles are next to nothing, which would bend no curve.
const by = fc.integer({ min: -2000, max: 2000 }).map((value) => value / 10_000);

describe("toneCurve", () => {
  it("starts with its two ends, on a straight line", () => {
    for (const control of controls) {
      const { points } = toneCurve(control, defaults, defaults);
      expect(points.map(({ kind, x, y }) => [kind, x, y])).toEqual([
        ["end", 0, 0],
        ["end", 1, 1],
      ]);
    }
  });

  it("puts a point under the pointer, also where sliders bend it", async () => {
    await fc.assert(
      fc.property(
        ...[fc.constantFrom(...controls), inside, height, by],
        (control, x, y, slid) => {
          const start = {
            ...defaults,
            ...Object.fromEntries(
              control.over.points.map(({ param }) => [param, slid]),
            ),
          };
          const { slot, changes } = toneCurve(control, start, defaults).add(
            0.5,
          )!;
          const values = { ...start, ...changes };
          const moved = toneCurve(control, values, defaults).move(slot, {
            ...{ x, y },
          });
          const { points } = toneCurve(
            control,
            { ...values, ...moved },
            defaults,
          );
          const point = points.find((one) => one.slot === slot)!;
          expect(point.x).toBeCloseTo(x, 6);
          // The point itself is from 0 to 1, in hundredths, and what the sliders
          // add is on top. Between two sliders that is more than either.
          const { over } = toneCurveOf(control, start)(x);
          const nearest = Num.clamp(y, { minimum: over, maximum: 1 + over });
          expect(Math.abs(point.y - nearest)).toBeLessThan(0.005 + 1e-6);
        },
      ),
    );
  });
});
