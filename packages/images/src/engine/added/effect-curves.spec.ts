import { Schema } from "effect";
import * as fc from "fast-check";
import { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { anyLevel } from "../../testings/plugin";
import {
  levelCurveOf,
  levelReader,
  LevelSteps,
  levelTable,
} from "../plugins/level-curve";
import { mixRgb } from "../tracks";
import {
  curvesAsControls,
  curvesAsParams,
  CurvesSchema,
  groundFrom,
} from "./effect-curves";

const axis = fc.constantFrom("tone" as const, "saturation" as const, "hue");
const by = fc.double({ min: -1, max: 1, noNaN: true });
const rgb = fc.tuple(anyLevel, anyLevel, anyLevel);
const row = fc.array(rgb, { minLength: 2, maxLength: 6 });

/** A curve with some points of its own, and how each is set. */
const curve = fc
  .uniqueArray(fc.integer({ min: 0, max: 20 }), { minLength: 2, maxLength: 6 })
  .chain((places) =>
    fc.record({
      axis,
      points: fc.constant(
        places
          .sort((a, b) => a - b)
          .map((at, i) => ({ slider: `point${i}`, at: at / 20 })),
      ),
      heights: fc.array(by, {
        minLength: places.length,
        maxLength: places.length,
      }),
    }),
  );
const named = { label: "Line", group: "Lines" };

describe("the curves of an effect", () => {
  it("are as high in a shader as where a person sees them", async () => {
    await fc.assert(
      fc.property(
        fc.array(curve, { minLength: 1, maxLength: 4 }),
        fc.integer({ min: 0, max: LevelSteps - 1 }),
        (lines, step) => {
          const curves = Object.fromEntries(
            lines.map(({ axis, points }, part) => [
              `line${part}`,
              {
                ...{ ...named, axis },
                points: points.map(({ slider, at }) => ({
                  ...{ slider: `${slider}of${part}`, at },
                })),
              },
            ]),
          );
          const controls = curvesAsControls(curves);
          const values = {
            ...Object.fromEntries(
              Object.entries(curvesAsParams(curves)).map(
                ([name, { default: initial }]) => [name, initial],
              ),
            ),
            ...Object.fromEntries(
              lines.flatMap(({ heights }, part) =>
                heights.map((height, i) => [`point${i}of${part}`, height]),
              ),
            ),
          };
          const table = { $: levelTable(controls, values) };
          controls.forEach((control, part) => {
            const read = levelReader(table, { axis: control.axis, part });
            const at = step / LevelSteps;
            expect(read(at)).toBeCloseTo(levelCurveOf(control, values)(at), 4);
          });
        },
      ),
    );
  });

  it("go on past their ends, hues from the other one", async () => {
    await fc.assert(
      fc.property(
        fc.array(by, { minLength: 97, maxLength: 97 }),
        anyLevel,
        (heights, far) => {
          const table = { $: heights.map((height) => d.vec4f(height)) };
          const level = levelReader(table, { axis: "tone", part: 0 });
          expect(level(1 + far)).toBe(level(1));
          expect(level(-far)).toBe(level(0));
          const around = levelReader(table, { axis: "hue", part: 0 });
          const quarter = Math.floor(far * 4) / 4;
          expect(around(quarter + 1)).toBe(around(quarter));
        },
      ),
    );
  });

  it("have their points from left to right", async () => {
    const isCurves = Schema.is(CurvesSchema);
    await fc.assert(
      fc.property(curve, ({ axis, points }) => {
        const line = { ...named, axis, points };
        expect(isCurves({ line })).toBe(true);
        expect(
          isCurves({ line: { ...line, points: points.toReversed() } }),
        ).toBe(false);
      }),
    );
  });
});

describe("groundFrom", () => {
  it("has the colors of each row, and what is between two", async () => {
    await fc.assert(
      fc.property(row, row, fc.nat(), anyLevel, (low, high, pick, y) => {
        const ground = groundFrom([low, high]);
        const i = pick % low.length;
        ground(i / (low.length - 1), 0).forEach((value, c) => {
          expect(value).toBeCloseTo(low[i]![c]!, 6);
        });
        ground(0, y).forEach((value, c) => {
          expect(value).toBeCloseTo(mixRgb(low[0]!, high[0]!, y)[c]!, 6);
        });
      }),
    );
  });
});
