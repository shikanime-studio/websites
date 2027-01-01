import type { GradingPoint } from "./grading-points";
import type { PlotCurve, PlotPoint, Values } from "./plot-points";
import { asAtFirst, isThere, placeIn, without } from "./grading-points";
import { hasRoomAt, placeBetween, snapped, toHundredth } from "./plot-points";

/** All points of a strip are halfway up. */
const Middle = 0.5;

/**
 * Points that are only moved from left to right, over the tones from black to
 * white, as a curve to pull at. What they do is said elsewhere.
 */
export function toneStrip(
  points: readonly (GradingPoint & { readonly place: string })[],
  values: Values,
): PlotCurve {
  const shown = points
    .map((point, slot) => ({
      ...{ slot, point, param: point.param },
      ...({ kind: point.usual < 0 ? "placed" : "fixed", y: Middle } as const),
      x: placeIn(point, values),
    }))
    .filter(({ point }) => isThere(point, values))
    .sort((a, b) => a.x - b.x || a.slot - b.slot)
    .map(({ point: _, ...plot }): PlotPoint => plot);
  /** One that people add, before one that was taken away. */
  const free = [...points]
    .sort((a, b) => a.usual - b.usual)
    .find((point) => !isThere(point, values));
  const isAtFirst = points.every(
    (point) => placeIn(point, values) === point.usual,
  );
  /** Only the places: what each does is not this strip's to forget. */
  const putBack = (point: GradingPoint & { readonly place: string }) =>
    point.usual < 0 ? asAtFirst(point) : { [point.place]: point.usual };

  return {
    points: shown,
    at: () => Middle,
    move: (slot, { x }) => {
      const point = points[slot];
      if (!point || !isThere(point, values)) return {};
      return {
        [point.place]: snapped(placeBetween(shown, slot, x), point.usual),
      };
    },
    add: (x) => {
      const at = toHundredth(x);
      if (!free || at < 0 || at > 1 || !hasRoomAt(shown, at)) return null;
      const changes = { ...without(free), [free.place]: at };
      return { slot: points.indexOf(free), x: at, y: Middle, changes };
    },
    remove: (slot) => (points[slot] ? without(points[slot]) : {}),
    putBack: (slot) => (points[slot] ? putBack(points[slot]) : {}),
    restored: isAtFirst ? null : Object.assign({}, ...points.map(putBack)),
  };
}
