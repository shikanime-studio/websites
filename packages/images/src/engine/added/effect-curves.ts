import type { CurveControl, Params, ParamSpec } from "../plugin";
import type { Ground, Track } from "../tracks";
import { Schema } from "effect";
import { freePoints, MostCurves, movablePoints } from "../plugins/level-curve";
import { mixRgb } from "../tracks";
import { Name, Words } from "./names";
import { ColorsSchema } from "./slider-looks";

/**
 * The curves of an effect of colors, as data: lines that a person bends, for the
 * shader to ask how high they are. Each has points of its own, which sliders
 * hold, and room for others that are placed on it.
 */

const Axes = ["tone", "saturation", "hue"] as const;
const MostPoints = 12;
const MostRows = 9;

const PlaceSchema = Schema.Finite.check(
  Schema.isBetween({ minimum: 0, maximum: 1 }),
);

const PointsSchema = Schema.Array(
  Schema.Struct({ slider: Name, at: PlaceSchema }),
).check(
  Schema.isBetweenLength(2, MostPoints),
  Schema.makeFilter(
    (points) =>
      points.every(({ at }, i) => i === 0 || at > points[i - 1]!.at) ||
      "the points of a curve go from left to right",
  ),
);

export const CurvesSchema = Schema.Record(
  Name,
  Schema.Struct({
    label: Words(40),
    group: Words(40),
    axis: Schema.Literals(Axes),
    points: PointsSchema,
    /** The colors that it leads to, as rows from the lowest to the highest. */
    ground: Schema.optionalKey(
      Schema.Array(ColorsSchema).check(Schema.isBetweenLength(2, MostRows)),
    ),
  }),
).check(Schema.isBetweenProperties(1, MostCurves));
export type CurvesData = typeof CurvesSchema.Type;

/** What is at a share of the way along evenly spaced things. */
function between<A, B>(
  all: readonly A[],
  share: number,
  mix: (from: A, to: A, by: number) => B,
): B {
  const along = Math.min(1, Math.max(0, share)) * (all.length - 1);
  const from = Math.min(Math.floor(along), all.length - 2);
  return mix(all[from]!, all[from + 1]!, along - from);
}

const colorAt = (track: Track, share: number) => between(track, share, mixRgb);

/** The colors between those of each row, and between the rows. */
export const groundFrom =
  (rows: readonly Track[]): Ground =>
  (x, y) =>
    between(rows, y, (low, high, by) =>
      mixRgb(colorAt(low, x), colorAt(high, x), by),
    );

/** Its points that have sliders, each called like its slider. */
const slidOf = (
  { points }: CurvesData[string],
  sliders: Readonly<Record<string, Pick<ParamSpec, "label" | "group">>> = {},
) =>
  movablePoints(
    points.map(({ slider, at }) => {
      const { label = slider, group } = sliders[slider] ?? {};
      return { param: slider, at, label, ...(group && { group }) };
    }),
  );

/** The curves as the engine knows things to drag. */
export const curvesAsControls = (curves: CurvesData): CurveControl[] =>
  Object.entries(curves).map(([name, curve]) => {
    const { label, group, axis, ground } = curve;
    return {
      ...{ kind: "curve", label, group, axis },
      ...(ground && { ground: groundFrom(ground) }),
      points: slidOf(curve).points,
      added: freePoints(name, label, group).added,
    };
  });

/** What says where the points of the curves are, also those placed on them. */
export const curvesAsParams = (
  curves: CurvesData,
  sliders?: Parameters<typeof slidOf>[1],
): Params =>
  Object.fromEntries([
    ...Object.values(curves).flatMap((curve) => slidOf(curve, sliders).params),
    ...Object.entries(curves).flatMap(
      ([name, { label, group }]) => freePoints(name, label, group).params,
    ),
  ]);
