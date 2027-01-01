import type { PointsControl } from "@shikanime-studio/images";
import type { PlotCurve, PlotPoint, Values } from "./plot-points";
import { toneCurveOf } from "@shikanime-studio/images";
import * as Num from "effect/Number";
import {
  hasRoomAt,
  placeBetween,
  toHundredth,
  unlessSame,
} from "./plot-points";

/** The points that are there, from left to right, where the curve is. */
const pointsOn = (
  { points }: PointsControl,
  values: Values,
  heightAt: (x: number) => number,
): readonly PlotPoint[] =>
  points
    .map(({ x, y }, slot): PlotPoint => {
      const isEnd = slot === 0 || slot === points.length - 1;
      const at = values[x]!;
      return {
        ...(isEnd ? { slot, kind: "end" } : { slot, kind: "placed", param: y }),
        ...{ x: at, y: heightAt(at) },
      };
    })
    .filter(({ x }) => x >= 0)
    .sort((a, b) => a.x - b.x || a.slot - b.slot);

/** A tone curve to pull at. `defaults` is how it is before anything is done. */
export function toneCurve(
  control: PointsControl,
  values: Values,
  defaults: Values,
): PlotCurve {
  const { points: places } = control;
  const curveAt = toneCurveOf(control, values);
  const points = pointsOn(control, values, (x) => curveAt(x).y);

  /** The sliders move the curve too, and the point is where that ends up. */
  const put = (slot: number, x: number, y: number) => {
    const names = places[slot]!;
    const { over } = curveAt(x);
    return {
      [names.x]: x,
      [names.y]: toHundredth(Num.clamp(y - over, { minimum: 0, maximum: 1 })),
    };
  };

  const putBack = (slot: number) => {
    const { x, y } = places[slot]!;
    return { [x]: defaults[x]!, [y]: defaults[y]! };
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
    // Those between the ends are not there at first.
    remove: putBack,
    putBack,
    restored: unlessSame(
      Object.assign({}, ...places.map((_, slot) => putBack(slot))),
      values,
    ),
  };
}
