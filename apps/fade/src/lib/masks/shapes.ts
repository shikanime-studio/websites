import type { Mask } from "@shikanime-studio/images";
import type { Point } from "../photos/zoom";
import { round } from "./brush";

/**
 * Masks with a shape that can be pulled at over the photo. Places are fractions
 * of the photo, and lengths fractions of its height.
 */

export type LinearMask = Extract<Mask, { kind: "linear" }>;
export type RadialMask = Extract<Mask, { kind: "radial" }>;
export type ShapedMask = LinearMask | RadialMask;

export const isShaped = (mask: Mask): mask is ShapedMask =>
  mask.kind === "linear" || mask.kind === "radial";

interface Limits {
  readonly min: number;
  readonly max: number;
}
/** How far a radial mask can be made wider or narrower than it is high. */
export const StretchLimits = { min: 0.1, max: 10 } as const satisfies Limits;
/** Of a linear mask. A line across a corner of the photo is beyond 0 or 1. */
export const PositionLimits = { min: -0.2, max: 1.2 } as const satisfies Limits;
const SizeLimits: Limits = { min: 0.01, max: 1 };
const Unit: Limits = { min: 0, max: 1 };

const within = (value: number, { min, max }: Limits) =>
  round(Math.min(Math.max(value, min), max));

/** What of a radial mask is pulled at. */
export type RadialPart =
  /** The middle, which moves it. */
  | "center"
  /** One end of its width or its height. */
  | "left"
  | "right"
  | "top"
  | "bottom"
  /** The line around it, which makes all of it larger. */
  | "edge"
  /** The line where it starts to fade. */
  | "fade"
  | "turn";

/** What of a linear mask is pulled at. */
export type LinearPart =
  /** Where it is half as strong. */
  | "line"
  /** Where it starts to fade, and where it ends. */
  | "start"
  | "end"
  | "turn";

/** Where a pointer took hold, and where it is now. */
export interface Pull {
  readonly from: Point;
  readonly to: Point;
  /** Of the photo: its width for each of its height. */
  readonly aspect: number;
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** The same direction, from -180 to 180 degrees. */
const wrap = (degrees: number) => {
  const turned = ((((degrees + 180) % 360) + 360) % 360) - 180;
  return round(turned);
};

const directionOf = (from: Point, to: Point) =>
  (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;

/** A place as a radial mask has it: along its width and its height. */
function withinRadial(
  { x, y, angle = 0 }: RadialMask,
  at: Point,
  aspect: number,
): Point {
  const [cos, sin] = [Math.cos(toRadians(angle)), Math.sin(toRadians(angle))];
  const [across, down] = [(at.x - x) * aspect, at.y - y];
  return { x: across * cos + down * sin, y: down * cos - across * sin };
}

/**
 * The place that is so many times as far out as the edge, along the width and
 * the height of a radial mask.
 */
export function placeOnRadial(
  { x, y, size, stretch = 1, angle = 0 }: RadialMask,
  out: Point,
  aspect: number,
): Point {
  const [cos, sin] = [Math.cos(toRadians(angle)), Math.sin(toRadians(angle))];
  const [wide, high] = [out.x * size * stretch, out.y * size];
  return {
    x: x + (wide * cos - high * sin) / aspect,
    y: y + wide * sin + high * cos,
  };
}

/** How far out a place is: 1 on the edge of the mask. */
function farOut(mask: RadialMask, at: Point, aspect: number): number {
  const { x, y } = withinRadial(mask, at, aspect);
  return Math.hypot(x / (mask.stretch ?? 1), y) / mask.size;
}

/** The ends of a radial mask, along its width and its height. */
export const RadialEnds = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  top: { x: 0, y: -1 },
  bottom: { x: 0, y: 1 },
} as const satisfies Partial<Record<RadialPart, Point>>;

/** A radial mask, after one of its parts was pulled from a place to another. */
export function pullRadial(
  mask: RadialMask,
  part: RadialPart,
  { from, to, aspect }: Pull,
): RadialMask {
  const { size, stretch = 1, softness, angle = 0 } = mask;
  const [start, end] = [from, to].map((at) => withinRadial(mask, at, aspect));
  const further = farOut(mask, to, aspect) - farOut(mask, from, aspect);
  switch (part) {
    case "center":
      return {
        ...mask,
        x: within(mask.x + to.x - from.x, Unit),
        y: within(mask.y + to.y - from.y, Unit),
      };
    case "left":
    case "right": {
      const width = size * stretch + RadialEnds[part].x * (end!.x - start!.x);
      return { ...mask, stretch: within(width / size, StretchLimits) };
    }
    case "top":
    case "bottom": {
      const height = size + RadialEnds[part].y * (end!.y - start!.y);
      const next = within(height, SizeLimits);
      // Its width stays, which is counted in heights.
      const wide = within((size * stretch) / next, StretchLimits);
      return { ...mask, size: next, stretch: wide };
    }
    case "edge":
      return { ...mask, size: within(size * (1 + further), SizeLimits) };
    case "fade":
      return { ...mask, softness: within(softness - further, Unit) };
    case "turn": {
      const metric = ({ x, y }: Point) => ({ x: x * aspect, y });
      const center = metric(mask);
      const by =
        directionOf(center, metric(to)) - directionOf(center, metric(from));
      return { ...mask, angle: wrap(angle + by) };
    }
  }
}

/** How far along a linear mask a place is: its position says where the line is. */
function alongLinear(angle: number, { x, y }: Point): number {
  const radians = toRadians(angle);
  return (y - 0.5) * Math.cos(radians) - (x - 0.5) * Math.sin(radians) + 0.5;
}

/** A place on a line of a linear mask, so far from its middle. */
export function placeOnLinear(
  { angle, position }: Pick<LinearMask, "angle" | "position">,
  across: number,
): Point {
  const [cos, sin] = [Math.cos(toRadians(angle)), Math.sin(toRadians(angle))];
  const down = position - 0.5;
  return {
    x: 0.5 - down * sin + across * cos,
    y: 0.5 + down * cos + across * sin,
  };
}

/** The lines of a linear mask, by what pulling at them does. */
export const linesOf = ({ angle, position, softness }: LinearMask) => ({
  start: { angle, position: position - softness / 2 },
  line: { angle, position },
  end: { angle, position: position + softness / 2 },
});

/** A linear mask, after one of its parts was pulled from a place to another. */
export function pullLinear(
  mask: LinearMask,
  part: LinearPart,
  { from, to }: Pull,
  /** What stays where it is while the mask is turned. */
  pivot: Point,
): LinearMask {
  const { angle, position, softness } = mask;
  const further = alongLinear(angle, to) - alongLinear(angle, from);
  switch (part) {
    case "line":
      return { ...mask, position: within(position + further, PositionLimits) };
    case "start":
      return { ...mask, softness: within(softness - 2 * further, Unit) };
    case "end":
      return { ...mask, softness: within(softness + 2 * further, Unit) };
    case "turn": {
      const by = directionOf(pivot, to) - directionOf(pivot, from);
      const turned = wrap(angle + by);
      const through = alongLinear(turned, pivot);
      return {
        ...{ ...mask, angle: turned },
        position: within(through, PositionLimits),
      };
    }
  }
}

/** Enough for a line that a lens bends to look bent, and not broken. */
const Samples = 96;
/** Beyond half of the diagonal, no line is over the photo any more. */
const Reach = 0.75;

const range = Array.from({ length: Samples + 1 }, (_, i) => i / Samples);

/** Places all along a line of a linear mask, from one side to the other. */
export const alongLine = (line: Pick<LinearMask, "angle" | "position">) =>
  range.map((share) => placeOnLinear(line, (2 * share - 1) * Reach));

/** Places around a radial mask, so many times as far out as its edge. */
export const aroundRadial = (mask: RadialMask, out: number, aspect: number) =>
  range.map((share) => {
    const turn = share * 2 * Math.PI;
    const at = { x: out * Math.cos(turn), y: out * Math.sin(turn) };
    return placeOnRadial(mask, at, aspect);
  });

/** Which places of a line to hold it at. */
export interface Grips {
  readonly middle: number;
  /** To turn it. There are none if hardly any of it is over the photo. */
  readonly ends: readonly number[];
}

/** Below that part of a line, there is no room to hold it at three places. */
const LeastHeld = 0.1;

/**
 * Where to hold a line, by where its places are in the frame: in the middle of
 * what shows of it, or as near to that as it comes.
 */
export function gripsOf(inFrame: readonly Point[]): Grips {
  const away = ({ x, y }: Point) =>
    Math.max(Math.abs(x - 0.5), Math.abs(y - 0.5));
  const shown = inFrame.flatMap((at, i) => (away(at) <= 0.5 ? [i] : []));
  const [first] = shown;
  const last = shown.at(-1);
  if (first === undefined || last === undefined) {
    const nearest = Math.min(...inFrame.map(away));
    return {
      middle: inFrame.findIndex((at) => away(at) === nearest),
      ends: [],
    };
  }
  const length = last - first;
  const at = (share: number) => Math.round(first + share * length);
  const hasRoom = length >= LeastHeld * inFrame.length;
  return { middle: at(0.5), ends: hasRoom ? [at(0.2), at(0.8)] : [] };
}
