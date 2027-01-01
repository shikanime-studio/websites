import type {
  Control,
  CurveControl,
  ParamSpec,
  PointsControl,
  RenderPlugin,
  Track,
} from "@shikanime-studio/images";
import type { Changes, Values } from "./plot-points";

/**
 * The points of the tools for color, each with a slider: those of a curve, the
 * tones that a curve is slid at, and wheels. Each can be moved, called something
 * else and taken away.
 */
export interface GradingPoint {
  /** The parameter that its slider sets, which it is also named by. */
  readonly param: string;
  /** That of where it is. What covers all tones has none. */
  readonly place: string | undefined;
  /** Where it is at first: below 0, it is not there. */
  readonly usual: number;
  /** What else is of this point alone, such as the hue of a wheel. */
  readonly others: readonly string[];
  /** Which one it is of those that people place, if it is one. */
  readonly number?: number;
}

export type Wheel = Extract<Control, { kind: "wheel" }>;

const isCurve = (control: Control): control is CurveControl | PointsControl =>
  control.kind === "curve" || control.kind === "points";

const placedOnes = (
  points: CurveControl["added"],
  { params }: RenderPlugin,
): GradingPoint[] =>
  points
    .map(({ x, y }) => ({ param: y, place: x, usual: params[x]!.default }))
    // The ends of a line are always there, and have no slider.
    .filter(({ usual }) => usual < 0)
    .map((point, i) => ({ ...point, others: [], number: i + 1 }));

const slidOnes = (points: CurveControl["points"]): GradingPoint[] =>
  points.map(({ param, place, at }) => ({
    ...{ param, place, usual: at, others: [] },
  }));

/** The points that a tone curve is slid at. */
export const tonesOf = ({ over }: PointsControl) => slidOnes(over.points);

/** A wheel, as a point among the tones. */
export function pointOfWheel(
  { amount, hue, level, place }: Wheel,
  { params }: RenderPlugin,
): GradingPoint {
  return {
    ...{ param: amount, place },
    usual: place === undefined ? 0 : params[place]!.default,
    others: level === undefined ? [hue] : [hue, level],
  };
}

/** All points of a control, there or not. */
function pointsOf(control: Control, plugin: RenderPlugin): GradingPoint[] {
  switch (control.kind) {
    case "curve":
      return [
        ...slidOnes(control.points),
        ...placedOnes(control.added, plugin),
      ];
    case "points":
      return [...tonesOf(control), ...placedOnes(control.points, plugin)];
    case "wheel":
      return [pointOfWheel(control, plugin)];
    default:
      return [];
  }
}

/** Where a point is. What has no place is always there. */
export const placeIn = ({ place }: GradingPoint, values: Values): number =>
  place === undefined ? 0 : values[place]!;

export const isThere = (point: GradingPoint, values: Values): boolean =>
  placeIn(point, values) >= 0;

/** The points of the curve of a group that are there, from left to right. */
export function curvePointsIn(
  plugin: RenderPlugin,
  group: string,
  values: Values,
): readonly GradingPoint[] {
  return (plugin.controls ?? [])
    .filter(isCurve)
    .filter((control) => (control.group ?? group) === group)
    .flatMap((control) =>
      pointsOf(control, plugin)
        .filter((point) => isThere(point, values))
        .sort((a, b) => placeIn(a, values) - placeIn(b, values)),
    );
}

/** What to set for a point to go away. */
export const without = ({ param, place, others }: GradingPoint): Changes =>
  place === undefined
    ? {}
    : {
        [place]: -1,
        ...Object.fromEntries([param, ...others].map((one) => [one, 0])),
      };

/** What to set for a point to be as it was at first. */
export const asAtFirst = (point: GradingPoint): Changes => ({
  ...without(point),
  ...(point.place === undefined
    ? { [point.param]: 0 }
    : { [point.place]: point.usual }),
});

const pointWhere = (
  plugin: RenderPlugin,
  isWanted: (point: GradingPoint) => boolean,
) =>
  (plugin.controls ?? [])
    .flatMap((control) => pointsOf(control, plugin))
    .find(isWanted);

/** The sliders that are for points of curves, there or not. */
export const curveParamsOf = (plugin: RenderPlugin): ReadonlySet<string> =>
  new Set(
    (plugin.controls ?? [])
      .filter(isCurve)
      .flatMap((control) => pointsOf(control, plugin))
      .map(({ param }) => param),
  );

/** Which wheel a slider is of, and what it sets of it. */
export function wheelWith({ controls = [] }: RenderPlugin, param: string) {
  const wheel = controls.find(
    (control): control is Wheel =>
      control.kind === "wheel" &&
      [control.hue, control.amount, control.level].includes(param),
  );
  if (!wheel) return null;
  if (wheel.hue === param) return { wheel, of: "hue" } as const;
  return { wheel, of: wheel.amount === param ? "amount" : "level" } as const;
}

/** Where the wheel of a slider is among the tones, if it has a place there. */
export function toneOf(
  plugin: RenderPlugin,
  param: string,
  values: Values,
): number {
  const held = wheelWith(plugin, param);
  return held ? placeIn(pointOfWheel(held.wheel, plugin), values) : 0;
}

/** Whether a slider does something: one of a wheel that is not there doesn't. */
export function isUsable(
  plugin: RenderPlugin,
  param: string,
  values: Values,
): boolean {
  return toneOf(plugin, param, values) >= 0;
}

/** Which of the points that people place has this slider, if one has. */
export const placedNumber = (plugin: RenderPlugin, param: string) =>
  pointWhere(plugin, (point) => point.param === param)?.number;

/** The point that goes away when this parameter is set to below 0. */
export const pointPlacedBy = (
  plugin: RenderPlugin,
  param: string,
): GradingPoint | undefined =>
  pointWhere(plugin, ({ place }) => place === param);

/** The curve that a point is on. */
const curveWith = (plugin: RenderPlugin, { param }: GradingPoint) =>
  (plugin.controls ?? [])
    .filter(isCurve)
    .find((control) =>
      pointsOf(control, plugin).some((point) => point.param === param),
    );

/**
 * Where the slider of a point does nothing. What is placed on a tone curve is
 * as high as it is far to the right then.
 */
export const restOf = (
  plugin: RenderPlugin,
  point: GradingPoint,
  values: Values,
): number =>
  point.number !== undefined && curveWith(plugin, point)?.kind === "points"
    ? placeIn(point, values)
    : plugin.params[point.param]!.default;

/** The colors along the slider of a point: those behind its place on a plot. */
export function trackOf(
  plugin: RenderPlugin,
  point: GradingPoint,
  values: Values,
): Track | undefined {
  const { track }: ParamSpec = plugin.params[point.param]!;
  const x = placeIn(point, values);
  if (x === point.usual) return track?.(values);
  const { ground } = curveWith(plugin, point) ?? {};
  return ground && [0, 0.25, 0.5, 0.75, 1].map((y) => ground(x, y));
}
