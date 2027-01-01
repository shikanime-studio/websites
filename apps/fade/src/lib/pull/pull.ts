import type {
  Control,
  CurveControl,
  PointsControl,
  RenderPlugin,
  Rgb,
} from "@shikanime-studio/images";
import type { CurveId } from "../edits/curve-picks";
import type {
  Changes,
  PlotCurve,
  PlotPoint,
  Values,
} from "../edits/plot-points";
import { measureColor } from "@shikanime-studio/images";
import * as Num from "effect/Number";
import {
  curveOf,
  pickPoint,
  placeOnCurve,
  plotCurveOf,
} from "../edits/curve-picks";
import { levelOf } from "../edits/level-points";
import { directionOf, pullOf } from "../edits/wheel";

/** Grading by a drag that starts on the photo, at the color to change. */

/** What a drag on the photo changes: a curve, or the wheels of a module. */
export type PullTarget =
  | ({ readonly kind: "curve" } & CurveId)
  | { readonly kind: "wheels"; readonly module: string };

/** How far a pointer went. 1 takes a value from nothing to all of it. */
export interface Went {
  readonly across: number;
  readonly up: number;
}

/** What a drag came to, to show where it began. */
export type Reading =
  | { readonly kind: "level"; readonly level: number }
  | { readonly kind: "hue"; readonly hue: number; readonly amount: number };

interface Pulled {
  readonly changes: Changes;
  readonly reading: Reading;
}

/** What was taken hold of by pressing a color. */
export interface Grip {
  /** The point of the curve that follows, if it is a curve. */
  readonly slot?: number;
  /** What to set once the pointer is this far from where it began. */
  readonly pull: (went: Went) => Pulled;
}

/** Up and to the right are both more, as on a slider and on a curve. */
const moreOf = ({ across, up }: Went) => across + up;

/** A point, and how much of what is between it and the next is its own. */
interface Share {
  readonly point: PlotPoint;
  readonly share: number;
}

/** The points on both sides of a place. Around the wheel, the last is first. */
function sharesAt(
  points: readonly PlotPoint[],
  x: number,
  isAround: boolean,
): readonly Share[] {
  const next = points.findIndex((point) => point.x > x);
  const [first, last] = [points[0], points.at(-1)];
  const before = next === 0 ? undefined : points.at(next < 0 ? -1 : next - 1);
  const after = next < 0 ? undefined : points[next];
  const left = before ?? (isAround ? last : undefined);
  const right = after ?? (isAround ? first : undefined);
  if (!left || !right) {
    const only = left ?? right;
    return only ? [{ point: only, share: 1 }] : [];
  }
  const from = before ? left.x : left.x - 1;
  const to = after ? right.x : right.x + 1;
  const along = Num.clamp((x - from) / (to - from), { minimum: 0, maximum: 1 });
  return [
    { point: left, share: 1 - along },
    { point: right, share: along },
  ].filter(({ share }) => share > 0);
}

/**
 * How much further points have to go, as the line between them is not straight.
 * At the top and the bottom they go no further, whatever is asked.
 */
const missing = (wanted: number, came: number) =>
  came === 0 ? 1 : Num.clamp(wanted / came, { minimum: 0.5, maximum: 2 });

/**
 * Takes hold of the points beside a color, as the sliders of red and orange are
 * for skin. Each goes as far as it takes for the curve to follow the pointer.
 */
function gripLevels(
  control: CurveControl,
  curveWith: (values: Values) => PlotCurve,
  values: Values,
  x: number,
): Grip | null {
  const curve = curveWith(values);
  const shares = sharesAt(curve.points, x, control.axis === "hue");
  const nearest = [...shares].sort((a, b) => b.share - a.share)[0];
  if (!nearest) return null;
  const whole = shares.reduce((sum, { share }) => sum + share * share, 0);
  const moving = (by: number) =>
    shares.reduce<Changes>((all, { point, share }) => {
      const y = point.y + (by * share) / whole;
      return { ...all, ...curve.move(point.slot, { x: point.x, y }) };
    }, {});
  const heightWith = (changes: Changes) =>
    curveWith({ ...values, ...changes }).at(x);
  const pull = (went: Went): Pulled => {
    // Nothing is halfway up a plot, so all of it is half the height.
    const wanted = moreOf(went) / 2;
    const came = heightWith(moving(wanted)) - curve.at(x);
    const changes = moving(wanted * missing(wanted, came));
    const level = levelOf(heightWith(changes));
    return { changes, reading: { kind: "level", level } };
  };
  return { slot: nearest.point.slot, pull };
}

/** This near to a point of a tone curve, that is what is pulled at. */
const Near = 0.06;

/** The point for a tone: one that was put near it, a new one, or the nearest. */
function tonePoint(
  curveWith: (values: Values) => PlotCurve,
  values: Values,
  x: number,
) {
  const { points } = curveWith(values);
  const byDistance = [...points].sort(
    (a, b) => Math.abs(a.x - x) - Math.abs(b.x - x),
  );
  const near = byDistance.find(
    (point) => point.kind === "placed" && Math.abs(point.x - x) <= Near,
  );
  const picked = near ? null : pickPoint(curveWith, values, x, "none");
  const slot = near?.slot ?? picked?.slot ?? byDistance[0]?.slot;
  return slot === undefined ? null : { slot, changes: picked?.changes ?? {} };
}

/** Takes hold of one point of a tone curve, which the others stay around. */
function gripTone(
  curveWith: (values: Values) => PlotCurve,
  values: Values,
  x: number,
): Grip | null {
  const held = tonePoint(curveWith, values, x);
  if (!held) return null;
  const { slot, changes: added } = held;
  const curve = curveWith({ ...values, ...added });
  const point = curve.points.find((one) => one.slot === slot);
  if (!point) return null;
  const pull = (went: Went): Pulled => {
    const y = Num.clamp(point.y + moreOf(went), { minimum: 0, maximum: 1 });
    return {
      changes: { ...added, ...curve.move(slot, { x: point.x, y }) },
      // How much brighter it is than it was without the curve.
      reading: { kind: "level", level: y - point.x },
    };
  };
  return { slot, pull };
}

/** Takes hold of the curve at a color, or of nothing for the hue of a gray. */
export function gripCurve(
  plugin: RenderPlugin,
  control: CurveControl | PointsControl,
  values: Values,
  color: Rgb,
): Grip | null {
  const x = placeOnCurve(control, color);
  if (x === null) return null;
  const curveWith = (now: Values) => plotCurveOf(plugin, control, now);
  return control.kind === "curve"
    ? gripLevels(control, curveWith, values, x)
    : gripTone(curveWith, values, x);
}

/** The wheels that are for a part of the tones, from black to white. */
const ToneWheels = ["Lift", "Gamma", "Gain"] as const;

type WheelControl = Extract<Control, { kind: "wheel" }>;

const isWheel = (control: Control): control is WheelControl =>
  control.kind === "wheel";

/** The wheel for how bright a color is. */
export function wheelFor(
  plugin: RenderPlugin,
  color: Rgb,
): WheelControl | undefined {
  const { brightness } = measureColor(color);
  const at = Math.min(
    ToneWheels.length - 1,
    Math.floor(brightness * ToneWheels.length),
  );
  return plugin.controls
    ?.filter(isWheel)
    .find(({ label }) => label === ToneWheels[at]);
}

/** Takes hold of the dot of a wheel, which goes the same way as the pointer. */
export function gripWheel(wheel: WheelControl, values: Values): Grip {
  const [hue, amount] = [values[wheel.hue] ?? 0, values[wheel.amount] ?? 0];
  const { x, y } = directionOf(hue);
  return {
    pull: ({ across, up }) => {
      const to = pullOf(
        { across: x * amount + across, down: y * amount - up },
        hue,
      );
      return {
        changes: { [wheel.hue]: to.hue, [wheel.amount]: to.amount },
        reading: { kind: "hue", ...to },
      };
    },
  };
}

/** Takes hold of what a target has for a color. */
export function gripOf(
  plugin: RenderPlugin,
  target: PullTarget,
  values: Values,
  color: Rgb,
): Grip | null {
  if (target.kind === "wheels") {
    const wheel = wheelFor(plugin, color);
    return wheel ? gripWheel(wheel, values) : null;
  }
  const control = curveOf(plugin, target);
  return control ? gripCurve(plugin, control, values, color) : null;
}

/** What to set for a grip to be as if it was never pulled at. */
export const undoOf = (grip: Grip, values: Values): Changes =>
  Object.fromEntries(
    Object.keys(grip.pull({ across: 0, up: 0 }).changes).flatMap((param) => {
      const value = values[param];
      return value === undefined ? [] : [[param, value]];
    }),
  );
