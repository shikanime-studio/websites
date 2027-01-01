import type { Blemish } from "@shikanime-studio/people";
import type { Edge, Shared } from "./tilt";
import { frameOfLean, lens, paramValues } from "@shikanime-studio/images";
import { Schema } from "effect";
import { Degree, edgesOf, leanOf, TiltLimitsSchema } from "./tilt";

/**
 * How far walls lean towards each other, as they do in a photo that is taken
 * from below or above. They are upright in the scene, so the perspective that
 * is right is the one in which the most lines go the same way.
 */

export const WallLimitsSchema = Schema.Struct({
  ...TiltLimitsSchema.fields,
  /** How much more has to speak for walls that lean in than for none. */
  leastGain: Schema.Finite,
});
export type WallLimits = typeof WallLimitsSchema.Type;

export const WallsSchema = Schema.Struct({
  /** Where the slider for it has to be. */
  vertical: Schema.Finite,
  /** How far all of it leans clockwise after that, in degrees. */
  tilt: Schema.Finite,
});
export type Walls = typeof WallsSchema.Type;

/** Between two places of the slider that are tried. */
const Step = 0.1;
/** How far from the best of them others are tried after that. */
const Halves = [Step / 2, Step / 4, Step / 8];

const { vertical: slider } = lens.params;
const { min, max } = slider!;

const places = Array.from(
  { length: Math.round((max - min) / Step) + 1 },
  (_, i) => min + i * Step,
);

/** How much nearer the lower edge is than the middle with the slider there. */
function leanAt(vertical: number): number {
  const params = paramValues(lens, { [lens.id]: { vertical } });
  const { lean = [0, 0] } = lens.lens(undefined, params);
  return lean[1] / frameOfLean(lean).zoom;
}

/** An edge as it is once the photo leans this much less towards its top. */
function leaningLess({ x, y, lean, isLevel }: Edge, perHeight: number): Edge {
  const scale = 1 / (1 - perHeight * y);
  const [right, down] = [-Math.sin(lean * Degree), Math.cos(lean * Degree)];
  const turn = scale * perHeight * down;
  return {
    ...{ x: x * scale, y: y * scale, isLevel },
    lean: Math.atan2(0 - right - x * turn, down + y * turn) / Degree,
  };
}

interface Tried extends Shared {
  readonly vertical: number;
}

const better = (best: Tried | null, one: Tried | null): Tried | null =>
  one && (!best || one.lines > best.lines) ? one : best;

/** What is right for walls that lean in, or nothing if no lines tell. */
export function wallsOf(
  picture: Blemish.Picture,
  limits: WallLimits,
): Walls | null {
  const upright = edgesOf(picture).filter(({ isLevel }) => !isLevel);
  const at = (vertical: number): Tried | null => {
    const perHeight = leanAt(vertical) / picture.height;
    const edges = upright.map((edge) => leaningLess(edge, perHeight));
    const shared = leanOf(edges, picture, limits);
    return shared && { ...shared, vertical };
  };
  const first = places.map(at).reduce(better, null);
  if (!first) return null;
  const closest = Halves.reduce(
    (best, step) =>
      [best.vertical - step, best.vertical + step]
        .filter((vertical) => vertical >= min && vertical <= max)
        .map(at)
        .reduce(better, best) ?? best,
    first,
  );
  const straight = at(0);
  const isClear =
    !straight || closest.lines > straight.lines * (1 + limits.leastGain);
  const { vertical, angle } = isClear ? closest : straight;
  return { vertical: Math.round(vertical * 100) / 100, tilt: angle };
}
