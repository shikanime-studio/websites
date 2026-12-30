import type { PointsControl } from "@shikanime-studio/images";
import { toneCurveAt } from "@shikanime-studio/images";
import * as Num from "effect/Number";

/**
 * The points of a tone curve as they are pulled at on its plot, and what to set
 * for each thing that is done to them. Places are from 0 to 1, up and across.
 */

type Values = Readonly<Record<string, number>>;

/** What to set, by parameter. */
export type Changes = Readonly<Record<string, number>>;

export interface Place {
  readonly x: number;
  readonly y: number;
}

export interface TonePoint extends Place {
  /** Which of the points of the control it is. */
  readonly slot: number;
  /** The ends can be moved, but not taken away. */
  readonly kind: "end" | "placed";
}

/** A new point, and what to set for it to be there. */
export interface AddedPoint {
  readonly slot: number;
  readonly changes: Changes;
}

/** Points are kept this far apart, so that each can be taken hold of. */
export const Apart = 0.02;

const toHundredth = (value: number) => Math.round(value * 100) / 100;

/** The points that are there, from left to right, where they are seen. */
export function tonePoints(control: PointsControl, values: Values) {
  const { points } = control;
  return points
    .map(({ x }, slot): TonePoint => {
      const at = values[x]!;
      const isEnd = slot === 0 || slot === points.length - 1;
      return {
        ...{ slot, kind: isEnd ? "end" : "placed", x: at },
        y: toneCurveAt(control, values, at).y,
      };
    })
    .filter(({ x }) => x >= 0)
    .sort((a, b) => a.x - b.x || a.slot - b.slot);
}

/** Put a point here, or as close as those beside it let it. */
export function movePoint(
  control: PointsControl,
  values: Values,
  slot: number,
  { x, y }: Place,
): Changes {
  const points = tonePoints(control, values);
  const index = points.findIndex((point) => point.slot === slot);
  if (index < 0) return {};
  const low = index === 0 ? 0 : points[index - 1]!.x + Apart;
  const high = index === points.length - 1 ? 1 : points[index + 1]!.x - Apart;
  const at = toHundredth(
    low > high
      ? points[index]!.x
      : Num.clamp(x, { minimum: low, maximum: high }),
  );
  // The sliders move the curve too, and the point is where that ends up.
  const { over } = toneCurveAt(control, values, at);
  const names = control.points[slot]!;
  return {
    [names.x]: at,
    [names.y]: toHundredth(Num.clamp(y - over, { minimum: 0, maximum: 1 })),
  };
}

/** A new point on the curve, or nothing where there is no room for one. */
export function addPoint(
  control: PointsControl,
  values: Values,
  x: number,
): AddedPoint | null {
  const slot = control.points.findIndex((point) => values[point.x]! < 0);
  const points = tonePoints(control, values);
  const at = toHundredth(x);
  const [first, last] = [points[0]!.x, points.at(-1)!.x];
  const hasRoom =
    at > first &&
    at < last &&
    points.every((point) => Math.abs(point.x - at) >= Apart - 1e-6);
  if (slot < 0 || !hasRoom) return null;
  const { y, over } = toneCurveAt(control, values, at);
  const names = control.points[slot]!;
  const changes = {
    [names.x]: at,
    [names.y]: toHundredth(Num.clamp(y - over, { minimum: 0, maximum: 1 })),
  };
  return { slot, changes };
}

/** In the middle of the widest gap, for who can't point at a place. */
export function widestGap(points: readonly Place[]): number {
  const gaps = points.slice(1).map((point, i) => {
    const { x } = points[i]!;
    return { width: point.x - x, middle: (point.x + x) / 2 };
  });
  return gaps.reduce((widest, gap) => (gap.width > widest.width ? gap : widest))
    .middle;
}

/** Take a point away. An end goes back to its corner. */
export function removePoint(
  { points }: PointsControl,
  defaults: Values,
  slot: number,
): Changes {
  const { x, y } = points[slot]!;
  return { [x]: defaults[x]!, [y]: defaults[y]! };
}

/** The point within reach of a place, if any. */
export function nearestPoint(
  points: readonly TonePoint[],
  place: Place,
  reach: number,
): TonePoint | undefined {
  const away = (point: TonePoint) =>
    Math.hypot(point.x - place.x, point.y - place.y);
  return points
    .filter((point) => away(point) <= reach)
    .sort((a, b) => away(a) - away(b))[0];
}
