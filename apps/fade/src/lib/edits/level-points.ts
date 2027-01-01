import type { CurveControl } from "@shikanime-studio/images";
import type { Place, PlotCurve, PlotPoint, Values } from "./plot-points";
import { levelCurveOf } from "@shikanime-studio/images";
import * as Num from "effect/Number";
import {
  hasRoomAt,
  placeBetween,
  snapped,
  toHundredth,
  unlessSame,
} from "./plot-points";

/** How high something is on the plot: nothing is halfway up. */
const toHeight = (value: number) => (value + 1) / 2;
export const levelOf = (y: number) =>
  toHundredth(Num.clamp(y * 2 - 1, { minimum: -1, maximum: 1 }));

/** A point of the control: what says where it is and how high. */
interface Slot {
  readonly kind: "fixed" | "placed";
  readonly place: string;
  readonly param: string;
  /** Where it is at first: below 0, it is not there. */
  readonly usual: number;
}

const slotsOf = ({ points, added }: CurveControl): readonly Slot[] => [
  ...points.map(({ param, place, at }) => ({
    ...({ kind: "fixed", place, param, usual: at } as const),
  })),
  ...added.map(({ x, y }) => ({
    ...({ kind: "placed", place: x, param: y, usual: -1 } as const),
  })),
];

const pointsOf = (slots: readonly Slot[], values: Values) =>
  slots
    .map(({ kind, place, param }, slot): PlotPoint => ({
      ...{ slot, kind, param },
      ...{ x: values[place]!, y: toHeight(values[param]!) },
    }))
    .filter(({ x }) => x >= 0)
    .sort((a, b) => a.x - b.x || a.slot - b.slot);

const put = ({ place, param }: Slot, { x, y }: Place) => ({
  [place]: x,
  [param]: levelOf(y),
});
const putBack = ({ place, param, usual }: Slot) => ({
  [place]: usual,
  [param]: 0,
});

/** A curve that bends away from a level line, to pull at. */
export function levelCurve(control: CurveControl, values: Values): PlotCurve {
  const slots = slotsOf(control);
  const points = pointsOf(slots, values);
  const curveAt = levelCurveOf(control, values);
  /** The last hue is the first one again. */
  const last = control.axis === "hue" ? 1 - 0.02 : 1;

  return {
    points,
    at: (x) => toHeight(curveAt(x)),
    move: (slot, { x, y }) => {
      const own = slots[slot];
      if (!own || !points.some((point) => point.slot === slot)) return {};
      const at = Math.min(last, placeBetween(points, slot, x));
      return put(own, { x: snapped(at, own.usual), y });
    },
    add: (x) => {
      const slot = slots.findIndex(
        ({ kind, place }) => kind === "placed" && values[place]! < 0,
      );
      const at = toHundredth(x);
      const isInside = at >= 0 && at <= last;
      if (slot < 0 || !isInside || !hasRoomAt(points, at)) return null;
      const y = toHeight(curveAt(at));
      return { slot, x: at, y, changes: put(slots[slot]!, { x: at, y }) };
    },
    remove: (slot) => {
      const own = slots[slot];
      return own ? { ...putBack(own), [own.place]: -1 } : {};
    },
    putBack: (slot) => {
      const own = slots[slot];
      return own ? putBack(own) : {};
    },
    restored: unlessSame(Object.assign({}, ...slots.map(putBack)), values),
  };
}
