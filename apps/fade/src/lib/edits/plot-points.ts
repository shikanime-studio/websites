import * as Num from "effect/Number";

/**
 * The points of a curve as they are pulled at on its plot, whatever it bends.
 * Places are from 0 to 1, up and across.
 */

/** What to set, by parameter. */
export type Changes = Readonly<Record<string, number>>;

export type Values = Readonly<Record<string, number>>;

export interface Place {
  readonly x: number;
  readonly y: number;
}

export interface PlotPoint extends Place {
  /** Which of the points of the control it is. */
  readonly slot: number;
  /**
   * An `end` goes anywhere and a `fixed` one up and down, but neither can be
   * taken away.
   */
  readonly kind: "end" | "fixed" | "placed";
  /** The parameter with a slider that it stands for, if there is one. */
  readonly param?: string;
}

/** A point for a screen reader: what it does, from `least` to 1. */
export interface Said {
  readonly text: string;
  readonly now: number;
  readonly least: number;
}

/** A new point, and what to set for it to be there. */
export interface AddedPoint extends Place {
  readonly slot: number;
  readonly changes: Changes;
}

/** A curve that can be pulled at. */
export interface PlotCurve {
  /** Those that are there, from left to right, where they are seen. */
  readonly points: readonly PlotPoint[];
  readonly at: (x: number) => number;
  /** Put a point here, or as close as those beside it let it. */
  readonly move: (slot: number, to: Place) => Changes;
  /** A new point on the curve, or nothing where there is no room for one. */
  readonly add: (x: number) => AddedPoint | null;
  /** Take a point away, or put it back where it was at first. */
  readonly remove: (slot: number) => Changes;
}

/** Points are kept this far apart, so that each can be taken hold of. */
export const Apart = 0.02;

export const toHundredth = (value: number) => Math.round(value * 100) / 100;

/** Whether a point could be here without being too close to another. */
export const hasRoomAt = (points: readonly Place[], x: number) =>
  points.every((point) => Math.abs(point.x - x) >= Apart - 1e-6);

/** As far across as the points beside it let this one go. */
export function placeBetween(
  points: readonly PlotPoint[],
  slot: number,
  x: number,
): number {
  const index = points.findIndex((point) => point.slot === slot);
  const [before, after] = [points[index - 1], points[index + 1]];
  const low = before ? before.x + Apart : 0;
  const high = after ? after.x - Apart : 1;
  return toHundredth(
    low > high
      ? points[index]!.x
      : Num.clamp(x, { minimum: low, maximum: high }),
  );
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

/** The point within reach of a place, if any. `height` is that of the plot. */
export function nearestPoint(
  points: readonly PlotPoint[],
  place: Place,
  reach: number,
  height = 1,
): PlotPoint | undefined {
  const away = (point: PlotPoint) =>
    Math.hypot(point.x - place.x, (point.y - place.y) * height);
  return points
    .filter((point) => away(point) <= reach)
    .sort((a, b) => away(a) - away(b))[0];
}
