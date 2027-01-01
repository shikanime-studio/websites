import type { Blemish } from "@shikanime-studio/people";
import { Schema } from "effect";

/**
 * How far a photo leans, by the long lines in it. Walls and horizons are upright
 * or level, so lines that all lean the same little bit say that the camera did.
 */

export const TiltLimitsSchema = Schema.Struct({
  /** In degrees. Who leans the camera further does it on purpose. */
  mostTilt: Schema.Finite,
  /** The shortest line that counts, as a part of the longest side. */
  shortestLine: Schema.Finite,
  /** How much has to speak for it: one line across the photo is 1. */
  leastLines: Schema.Finite,
});
export type TiltLimits = typeof TiltLimitsSchema.Type;

/** In degrees, between two angles that are tried. */
const Step = 0.25;
/** How far the edge at one place can point away from its line, in degrees. */
const Waver = 3;
/** Lines that lean nearly the same speak for the angle between them. */
const Near = 3;
/** A change of brightness of 1 in so much is an edge, from 0 to 1. */
const LeastEdge = 0.08;

export const Degree = Math.PI / 180;

/** A place on an edge, from the middle of the picture. */
export interface Edge {
  readonly x: number;
  readonly y: number;
  /** How far it leans from level, or from upright, in degrees. */
  readonly lean: number;
  readonly isLevel: boolean;
}

function brightnessOf({ data, width, height }: Blemish.Picture): Float32Array {
  return Float32Array.from(
    { length: width * height },
    (_, i) =>
      (0.299 * data[i * 4]! +
        0.587 * data[i * 4 + 1]! +
        0.114 * data[i * 4 + 2]!) /
      255,
  );
}

/** Where brightness changes, and along which line. */
export function edgesOf(picture: Blemish.Picture): Edge[] {
  const { width, height } = picture;
  const light = brightnessOf(picture);
  const isClear = (at: number) => picture.data[at * 4 + 3] === 0;
  /** What lies beside a clear place would give the outline of what was cut. */
  const isByClear = (at: number) =>
    [at - width, at, at + width].some(
      (middle) => isClear(middle - 1) || isClear(middle) || isClear(middle + 1),
    );
  const edges: Edge[] = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const at = y * width + x;
      const diagonal = light[at + width + 1]! - light[at - width - 1]!;
      const other = light[at - width + 1]! - light[at + width - 1]!;
      const right =
        (diagonal + other + 2 * (light[at + 1]! - light[at - 1]!)) / 8;
      const down =
        (diagonal - other + 2 * (light[at + width]! - light[at - width]!)) / 8;
      if (Math.hypot(right, down) < LeastEdge) continue;
      if (isByClear(at)) continue;
      const isLevel = Math.abs(down) > Math.abs(right);
      // Clockwise, as the eye sees it: y goes down.
      const lean = isLevel
        ? Math.atan(-right / down) / Degree
        : Math.atan(down / right) / Degree;
      edges.push({ x: x - width / 2, y: y - height / 2, lean, isLevel });
    }
  }
  return edges;
}

/** How much speaks for lines of this lean: long ones far more than short. */
function linesAt(
  edges: readonly Edge[],
  angle: number,
  long: number,
  shortest: number,
): number {
  const [cos, sin] = [Math.cos(angle * Degree), Math.sin(angle * Degree)];
  const rows = [new Uint32Array(2 * long + 1), new Uint32Array(2 * long + 1)];
  for (const { x, y, isLevel } of edges) {
    const across = isLevel ? y * cos - x * sin : x * cos + y * sin;
    rows[Number(isLevel)]![Math.round(across) + long]!++;
  }
  return rows
    .flatMap((row) => [...row])
    .filter((count) => count >= shortest * long)
    .reduce((sum, count) => sum + (count / long) ** 2, 0);
}

/** The first of some edges, sorted by their lean, that leans at least so much. */
function firstFrom(sorted: readonly Edge[], lean: number): number {
  let [low, high] = [0, sorted.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sorted[middle]!.lean < lean) low = middle + 1;
    else high = middle;
  }
  return low;
}

/**
 * How far a picture leans clockwise, in degrees. Nothing when there are too few
 * long lines to tell. What is transparent in it says nothing.
 */
export function tiltOf(
  picture: Blemish.Picture,
  limits: TiltLimits,
): number | null {
  const all = edgesOf(picture);
  const from = (isLevel: boolean) =>
    leanOf(
      all.filter((edge) => edge.isLevel === isLevel),
      picture,
      limits,
    )?.angle ?? null;
  // A wall that goes into the distance has level lines that lean. Its upright
  // ones don't.
  return from(false) ?? from(true);
}

/** An angle that lines share, and how much speaks for it. */
export interface Shared {
  readonly angle: number;
  readonly lines: number;
}

/** The angle that the most and longest lines share, if enough of them do. */
export function leanOf(
  edges: readonly Edge[],
  picture: Blemish.Picture,
  { mostTilt, shortestLine, leastLines }: TiltLimits,
): Shared | null {
  const long = Math.ceil(Math.hypot(picture.width, picture.height));
  const side = Math.max(picture.width, picture.height);
  const shortest = (shortestLine * side) / long;
  const tries = Math.round(mostTilt / Step);
  // Beyond what is corrected, or the last angle would stand for all of them.
  const angles = Array.from(
    { length: 2 * (tries + Near) + 1 },
    (_, i) => (i - tries - Near) * Step,
  );
  const sorted = [...edges].sort((a, b) => a.lean - b.lean);
  const lines = angles.map((angle) => {
    const from = firstFrom(sorted, angle - Waver);
    const along = sorted.slice(from, firstFrom(sorted, angle + Waver));
    return linesAt(along, angle, long, shortest);
  });
  const near = lines.map((_, i) =>
    lines.slice(Math.max(0, i - Near), i + Near + 1).reduce((sum, one, j) => {
      const far = Math.abs(j + Math.max(0, i - Near) - i);
      return sum + one * (1 - far / (Near + 1));
    }, 0),
  );
  const most = Math.max(...near);
  if (most < leastLines) return null;
  const angle = angles[near.indexOf(most)]!;
  return Math.abs(angle) > mostTilt ? null : { angle, lines: most };
}
