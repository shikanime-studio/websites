import type { PointsControl } from "@shikanime-studio/images";
import type { PlotCurve, PlotPoint, Values } from "./plot-points";
import { toneCurveOf } from "@shikanime-studio/images";
import * as Num from "effect/Number";
import { hasRoomAt, placeBetween, toHundredth } from "./plot-points";

/** A tone curve to pull at. `defaults` is how it is before anything is done. */
export function toneCurve(
  control: PointsControl,
  values: Values,
  defaults: Values,
): PlotCurve {
  const { points: places } = control;
  const curveAt = toneCurveOf(control, values);
  const points = places
    .map(({ x }, slot): PlotPoint => {
      const isEnd = slot === 0 || slot === places.length - 1;
      const at = values[x]!;
      return {
        ...{ slot, kind: isEnd ? "end" : "placed" },
        ...{ x: at, y: curveAt(at).y },
      };
    })
    .filter(({ x }) => x >= 0)
    .sort((a, b) => a.x - b.x || a.slot - b.slot);

  /** The sliders move the curve too, and the point is where that ends up. */
  const put = (slot: number, x: number, y: number) => {
    const names = places[slot]!;
    const { over } = curveAt(x);
    return {
      [names.x]: x,
      [names.y]: toHundredth(Num.clamp(y - over, { minimum: 0, maximum: 1 })),
    };
  };

  return {
    points,
    at: (x) => curveAt(x).y,
    move: (slot, { x, y }) =>
      points.some((point) => point.slot === slot)
        ? put(slot, placeBetween(points, slot, x), y)
        : {},
    add: (x) => {
      const slot = places.findIndex((point) => values[point.x]! < 0);
      const at = toHundredth(x);
      const isInside = at > points[0]!.x && at < points.at(-1)!.x;
      if (slot < 0 || !isInside || !hasRoomAt(points, at)) return null;
      const { y } = curveAt(at);
      return { slot, x: at, y, changes: put(slot, at, y) };
    },
    remove: (slot) => {
      const { x, y } = places[slot]!;
      return { [x]: defaults[x]!, [y]: defaults[y]! };
    },
  };
}
