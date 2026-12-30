import type { CurveControl } from "@shikanime-studio/images";
import type { PlotCurve, PlotPoint, Values } from "./plot-points";
import { levelCurveOf } from "@shikanime-studio/images";
import * as Num from "effect/Number";
import { hasRoomAt, placeBetween, toHundredth } from "./plot-points";

/** How high something is on the plot: nothing is halfway up. */
const toHeight = (value: number) => (value + 1) / 2;
export const levelOf = (y: number) =>
  toHundredth(Num.clamp(y * 2 - 1, { minimum: -1, maximum: 1 }));

/** A curve that bends away from a level line, to pull at. */
export function levelCurve(control: CurveControl, values: Values): PlotCurve {
  const { points: fixed, added, axis } = control;
  const curveAt = levelCurveOf(control, values);
  /** The last hue is the first one again, which has a point. */
  const last = axis === "hue" ? 1 - 0.02 : 1;
  const points = [
    ...fixed.map(({ param, at }, slot): PlotPoint => ({
      ...{ slot, kind: "fixed", param },
      ...{ x: at, y: toHeight(values[param]!) },
    })),
    ...added
      .map(({ x, y }, i): PlotPoint => ({
        ...{ slot: fixed.length + i, kind: "placed" },
        ...{ x: values[x]!, y: toHeight(values[y]!) },
      }))
      .filter(({ x }) => x >= 0),
  ].sort((a, b) => a.x - b.x);

  return {
    points,
    at: (x) => toHeight(curveAt(x)),
    move: (slot, { x, y }) => {
      const own = fixed[slot];
      if (own) return { [own.param]: levelOf(y) };
      const names = added[slot - fixed.length];
      if (!names || !points.some((point) => point.slot === slot)) return {};
      const at = Math.min(last, placeBetween(points, slot, x));
      return { [names.x]: at, [names.y]: levelOf(y) };
    },
    add: (x) => {
      const free = added.findIndex((point) => values[point.x]! < 0);
      const at = toHundredth(x);
      const isInside = at >= 0 && at <= last;
      if (free < 0 || !isInside || !hasRoomAt(points, at)) return null;
      const y = toHeight(curveAt(at));
      const names = added[free]!;
      const changes = { [names.x]: at, [names.y]: levelOf(y) };
      return { slot: fixed.length + free, x: at, y, changes };
    },
    remove: (slot) => {
      const own = fixed[slot];
      if (own) return { [own.param]: 0 };
      const names = added[slot - fixed.length];
      return names ? { [names.x]: -1, [names.y]: 0 } : {};
    },
  };
}
