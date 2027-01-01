import type { PointsControl } from "../plugin";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyColor, applyPlugin } from "../../testings/plugin";
import { measureColor } from "../color-math";
import { paramValues } from "../plugin";
import {
  curve,
  CurveChannels,
  CurveKnots,
  curveThrough,
  toneCurveAt,
} from "./curve";

const primaries = ["red", "green", "blue"] as const;

const level = fc.double({ min: 0, max: 1, noNaN: true });
const heights = fc.tuple(level, level, level, level, level);
type Heights = typeof heights extends fc.Arbitrary<infer A> ? A : never;

/** The curve through heights at even distances. */
const evenly = (points: readonly number[], x: number) =>
  curveThrough(
    points.map((y, i) => ({ x: i / 4, y })),
    x,
  );

/** Up to five points anywhere, in no order. */
const anywhere = fc.uniqueArray(
  fc.record({ x: fc.nat(20).map((x) => x / 20), y: level }),
  { maxLength: 5, selector: ({ x }) => x },
);

describe("curveThrough", () => {
  it("goes through every point", async () => {
    await fc.assert(
      fc.property(heights, (points) => {
        points.forEach((height, i) => {
          expect(evenly(points, i / 4)).toBeCloseTo(height, 5);
        });
      }),
    );
  });

  it("goes through points wherever they are, however few", async () => {
    await fc.assert(
      fc.property(anywhere, (points) => {
        for (const { x, y } of points) {
          expect(curveThrough(points, x)).toBeCloseTo(y, 5);
        }
      }),
    );
  });

  it("only moves tones along past the outermost points", async () => {
    await fc.assert(
      fc.property(anywhere, level, (points, x) => {
        const [first, last] = [
          points.reduce((a, b) => (b.x < a.x ? b : a), { x: 2, y: 2 }),
          points.reduce((a, b) => (b.x > a.x ? b : a), { x: -1, y: -1 }),
        ];
        fc.pre(x <= first.x || x >= last.x);
        const near = x <= first.x && points.length > 0 ? first : last;
        expect(curveThrough(points, x)).toBeCloseTo(
          points.length > 0 ? near.y + x - near.x : x,
          5,
        );
      }),
    );
  });

  it("stays between the two points around it", async () => {
    await fc.assert(
      fc.property(heights, level, (points, x) => {
        const i = Math.min(Math.floor(x * 4), 3);
        const pair = [points[i]!, points[i + 1]!];
        expect(evenly(points, x)).toBeGreaterThanOrEqual(
          Math.min(...pair) - 1e-6,
        );
        expect(evenly(points, x)).toBeLessThanOrEqual(Math.max(...pair) + 1e-6);
      }),
    );
  });

  it("never turns back when its points do not", async () => {
    await fc.assert(
      fc.property(heights, level, level, (points, a, b) => {
        const rising = [...points].sort((p, q) => p - q) as Heights;
        const [low, high] = [Math.min(a, b), Math.max(a, b)];
        expect(evenly(rising, high)).toBeGreaterThanOrEqual(
          evenly(rising, low) - 1e-6,
        );
      }),
    );
  });

  it("has no jumps, also past its ends", async () => {
    const wide = fc.double({ min: -1, max: 3, noNaN: true });
    await fc.assert(
      fc.property(heights, wide, (points, x) => {
        expect(
          Math.abs(evenly(points, x + 1e-4) - evenly(points, x)),
        ).toBeLessThan(0.002);
      }),
    );
  });
});

const controls = curve.controls as readonly PointsControl[];
const all = controls[0]!;
const valuesOf = (params: Readonly<Record<string, number>>) =>
  paramValues(curve, { curve: params });

/** Points for a curve, well apart and in any of its places. */
const placed = fc
  .record({
    ends: fc.tuple(level, level),
    inner: fc.uniqueArray(
      fc.record({ x: fc.integer({ min: 1, max: 24 }), y: level }),
      { maxLength: 8, selector: ({ x }) => x },
    ),
  })
  .map(({ ends, inner }) => [
    { x: 0, y: ends[0] },
    ...inner.map(({ x, y }) => ({ x: x / 25, y })),
    { x: 1, y: ends[1] },
  ]);
type Placed = typeof placed extends fc.Arbitrary<infer A> ? A : never;

/** The settings that put points there. The white point is the last one. */
const putting = ({ points }: PointsControl, at: Placed) =>
  Object.fromEntries(
    at.flatMap(({ x, y }, i) => {
      const place = i === at.length - 1 ? points.at(-1)! : points[i]!;
      return [
        [place.x, x],
        [place.y, y],
      ];
    }),
  );

const slid = fc
  .array(fc.double({ min: -0.5, max: 0.5, noNaN: true }), {
    ...{ minLength: 5, maxLength: 5 },
  })
  .map((by) =>
    Object.fromEntries(all.over.points.map(({ param }, i) => [param, by[i]!])),
  );

const limits = fc.record({
  whiteLimit: fc.double({ min: 0.5, max: 1, noNaN: true }),
  whiteSoftness: level,
  blackLimit: fc.double({ min: 0, max: 0.5, noNaN: true }),
  blackSoftness: level,
});

/** The limits when nothing is held. */
const freed = {
  ...{ whiteLimit: 1, whiteSoftness: 0 },
  ...{ blackLimit: 0, blackSoftness: 0 },
};

describe("toneCurveAt", () => {
  it("goes through every point, wherever it is", async () => {
    await fc.assert(
      fc.property(placed, (points) => {
        const values = valuesOf(putting(all, points));
        for (const { x, y } of points) {
          expect(toneCurveAt(all, values, x).y).toBeCloseTo(y, 4);
        }
      }),
    );
  });

  it("never turns back when its points do not", async () => {
    await fc.assert(
      fc.property(placed, level, level, (points, a, b) => {
        const heights = points.map(({ y }) => y).sort((p, q) => p - q);
        const rising = [...points]
          .sort((p, q) => p.x - q.x)
          .map(({ x }, i) => ({ x, y: heights[i]! }));
        const values = valuesOf(putting(all, rising));
        const [low, high] = [Math.min(a, b), Math.max(a, b)];
        expect(toneCurveAt(all, values, high).y).toBeGreaterThanOrEqual(
          toneCurveAt(all, values, low).y - 1e-5,
        );
      }),
    );
  });

  it("bends as a whole when one point is pulled", async () => {
    const inside = fc.double({ min: 0.05, max: 0.95, noNaN: true });
    await fc.assert(
      fc.property(inside, inside, inside, (x, y, tone) => {
        fc.pre(Math.abs(y - x) > 0.02);
        const values = valuesOf(
          putting(all, [
            { x: 0, y: 0 },
            { x, y },
            { x: 1, y: 1 },
          ]),
        );
        const by = toneCurveAt(all, values, tone).y - tone;
        expect(Math.sign(by)).toBe(Math.sign(y - x));
      }),
    );
  });

  it("adds what the sliders do to what the points do", async () => {
    await fc.assert(
      fc.property(placed, slid, level, (points, sliders, tone) => {
        const put = putting(all, points);
        const { y, over } = toneCurveAt(
          all,
          valuesOf({ ...put, ...sliders }),
          tone,
        );
        const alone = toneCurveAt(all, valuesOf(put), tone).y;
        expect(y).toBeCloseTo(Math.min(1, Math.max(0, alone + over)), 4);
        // Without points, it is what it was before there were any.
        const values = valuesOf(sliders);
        const by = all.over.points.map(({ param, at: from }) =>
          Math.min(1, Math.max(0, from + values[param]!)),
        );
        expect(toneCurveAt(all, values, tone).y).toBeCloseTo(
          evenly(by, tone),
          5,
        );
      }),
    );
  });

  it("is what the module does to a tone, for all colors or one", async () => {
    await fc.assert(
      fc.property(
        placed,
        slid,
        level,
        fc.nat(CurveChannels.length - 1),
        level,
        limits,
        (points, sliders, tone, channel, strength, held) => {
          const control = controls[channel]!;
          const params = {
            ...putting(control, points),
            ...Object.fromEntries(
              Object.values(sliders).map((by, i) => [
                control.over.points[i]!.param,
                by,
              ]),
            ),
            ...{ [control.strength]: strength, ...held },
          };
          const values = valuesOf(params);
          const { out } = toneCurveAt(control, values, tone);
          // The limits are for all channels, bent or not.
          const flat = toneCurveAt(control, valuesOf(held), tone).out;
          const bent = applyPlugin(curve, params, [tone, tone, tone]);
          bent.forEach((value, i) => {
            const isBent = ["all", "brightness", primaries[i]].includes(
              CurveChannels[channel],
            );
            expect(value).toBeCloseTo(isBent ? out : flat, 4);
          });
          // The colors behind the curve say what it does to a gray.
          const { y } = toneCurveAt(control, values, tone);
          const free = applyPlugin(
            curve,
            { ...params, ...freed, [control.strength]: 1 },
            [tone, tone, tone],
          );
          free.forEach((value, i) => {
            expect(value).toBeCloseTo(control.ground!(tone, y)[i]!, 4);
          });
        },
      ),
    );
  });
});

describe("the strength and the limits of the curves", () => {
  it("goes from the color as it was to what the curve makes of it", async () => {
    await fc.assert(
      fc.property(placed, anyColor, level, (points, color, strength) => {
        const at = (by: number) =>
          applyPlugin(
            curve,
            { ...putting(all, points), allStrength: by },
            color,
          );
        const [none, full] = [at(0), at(1)];
        at(strength).forEach((value, i) => {
          expect(none[i]).toBeCloseTo(color[i]!, 5);
          const share = color[i]! + (full[i]! - color[i]!) * strength;
          expect(value).toBeCloseTo(share, 4);
        });
      }),
    );
  });

  it("lets nothing out of the limits, whatever the curves do", async () => {
    await fc.assert(
      fc.property(placed, anyColor, limits, (points, color, held) => {
        const made = applyPlugin(
          curve,
          { ...putting(all, points), ...held },
          color.map((value) => value * 2) as [number, number, number],
        );
        for (const value of made) {
          expect(value).toBeLessThanOrEqual(held.whiteLimit + 1e-3);
          expect(value).toBeGreaterThanOrEqual(held.blackLimit - 1e-3);
        }
      }),
    );
  });
});

describe("the curve for brightness", () => {
  const control = controls[CurveChannels.indexOf("brightness")]!;
  const primary = fc.double({ min: 0, max: 1, noNaN: true });
  const color = fc.tuple(primary, primary, primary);

  it("gives a color the brightness it says, and keeps the rest", async () => {
    await fc.assert(
      fc.property(placed, color, level, (points, from, strength) => {
        const params = {
          ...putting(control, points),
          ...{ brightnessStrength: strength },
        };
        const { brightness } = measureColor(from);
        const { out } = toneCurveAt(control, valuesOf(params), brightness);
        const made = applyPlugin(curve, params, from);
        expect(measureColor(made).brightness).toBeCloseTo(out, 3);
        made.forEach((value, i) => {
          expect(value - made[0]).toBeCloseTo(from[i]! - from[0], 4);
        });
      }),
    );
  });

  it("comes after the others, and before the limits", async () => {
    await fc.assert(
      fc.property(placed, placed, color, limits, (first, then, from, held) => {
        const [whole, bright] = [putting(all, first), putting(control, then)];
        const once = applyPlugin(curve, { ...whole, ...bright, ...held }, from);
        const inTurn = applyPlugin(
          curve,
          { ...bright, ...held },
          applyPlugin(curve, whole, from),
        );
        once.forEach((value, i) => expect(value).toBeCloseTo(inTurn[i]!, 4));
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

  it("moves a tone at a point, wherever that was moved to", async () => {
    await fc.assert(
      fc.property(fc.nat(4), level, offset, (i, tone, by) => {
        const params = {
          ...Object.fromEntries(CurveKnots.map((knot) => [`all${knot}At`, -1])),
          [`all${CurveKnots[i]}`]: by,
          [`all${CurveKnots[i]}At`]: tone,
        };
        const expected = Math.min(1, Math.max(0, tone + by));
        for (const value of applyPlugin(curve, params, [tone, tone, tone])) {
          expect(value).toBeCloseTo(expected, 5);
        }
      }),
    );
  });

  it("does nothing by points that only moved", async () => {
    const places = fc.record(
      Object.fromEntries(CurveKnots.map((knot) => [`all${knot}At`, level])),
    );
    await fc.assert(
      fc.property(places, anyColor, (moved, color) => {
        applyPlugin(curve, moved, color).forEach((value, i) =>
          expect(value).toBeCloseTo(color[i]!, 5),
        );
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
