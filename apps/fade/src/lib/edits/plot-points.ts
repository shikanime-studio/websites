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
   * An `end` can't be taken away. A `fixed` one is there from the start, and can
   * go back to where it was then.
   */
  readonly kind: "end" | "fixed" | "placed";
  /** The parameter that its slider sets, which it is also named by. */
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
  /** Take a point away, or put an end back in its corner. */
  readonly remove: (slot: number) => Changes;
  /** Put a point back where it was at first. One that was placed goes away. */
  readonly putBack: (slot: number) => Changes;
  /** What to set for all points to be as at first, or nothing if they are. */
  readonly restored: Changes | null;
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

/** These changes, unless everything is that way already. */
export const unlessSame = (changes: Changes, values: Values): Changes | null =>
  Object.entries(changes).some(([param, value]) => values[param] !== value)
    ? changes
    : null;

/** Closer than this to where a point was at first, it goes there. */
const Snap = 0.0075;

/** Exactly where a point was at first, for one that is put as good as there. */
export const snapped = (x: number, usual: number): number =>
  Math.abs(x - usual) < Snap ? usual : x;

/** In the middle of the widest gap, for who can't point at a place. */
export function widestGap(points: readonly Pick<Place, "x">[]): number {
  const places = [0, ...points.map(({ x }) => x), 1];
  const gaps = places.slice(1).map((x, i) => {
    const before = places[i]!;
    return { width: x - before, middle: (x + before) / 2 };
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
