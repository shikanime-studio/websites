import type { Blemish } from "@shikanime-studio/people";

/**
 * How sharp a picture is, by how steep its edges are. A steep edge goes from
 * dark to bright within a pixel. In a blurred picture even the steepest take
 * many, whatever is in it and however bright it is.
 */

/** A part of a picture, in pixels. `right` and `bottom` are just outside. */
export interface Area {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** The length of a stretch of pixels in which an edge is looked for. */
export const Stretch = 32;
/** What differs less, of 1, can be noise or an even surface. */
const LeastContrast = 0.15;
/** Edges that are worth a verdict. */
const FewestEdges = 12;
/** So much is blurred on purpose, or crosses the stretch at a slant. */
const Sharpest = 0.9;

export const wholeOf = ({ width, height }: Blemish.Picture): Area => ({
  ...{ left: 0, top: 0 },
  ...{ right: width, bottom: height },
});

const brightnessAt = ({ data }: Blemish.Picture, pixel: number): number =>
  (0.299 * data[pixel * 4]! +
    0.587 * data[pixel * 4 + 1]! +
    0.114 * data[pixel * 4 + 2]!) /
  255;

/** The steepest step of a stretch, as a part of all that it differs by. */
function steepnessOf(
  picture: Blemish.Picture,
  start: number,
  step: number,
): number | null {
  let before = brightnessAt(picture, start);
  let [least, most, steepest] = [before, before, 0];
  for (let i = 1; i < Stretch; i++) {
    const now = brightnessAt(picture, start + i * step);
    least = Math.min(least, now);
    most = Math.max(most, now);
    steepest = Math.max(steepest, Math.abs(now - before));
    before = now;
  }
  return most - least < LeastContrast ? null : steepest / (most - least);
}

/** What most of these are below, or nothing when they are too few to tell. */
function sharpestOf(edges: number[]): number | null {
  if (edges.length < FewestEdges) return null;
  edges.sort((a, b) => a - b);
  return edges[Math.floor((edges.length - 1) * Sharpest)]!;
}

/**
 * How sharp a part of a picture is, up to 1, or nothing where no edges are. A
 * camera that moved blurs in one direction only, so both have to be sharp.
 */
export function sharpnessOf(
  picture: Blemish.Picture,
  { left, top, right, bottom }: Area = wholeOf(picture),
): number | null {
  const { width } = picture;
  const [across, down]: [number[], number[]] = [[], []];
  const look = (edges: number[], start: number, step: number) => {
    const steepness = steepnessOf(picture, start, step);
    if (steepness !== null) edges.push(steepness);
  };
  // Every other line is enough, and half the work.
  for (let y = top; y < bottom; y += 2) {
    for (let x = left; x + Stretch <= right; x += Stretch) {
      look(across, y * width + x, 1);
    }
  }
  for (let x = left; x < right; x += 2) {
    for (let y = top; y + Stretch <= bottom; y += Stretch) {
      look(down, y * width + x, width);
    }
  }
  const known = [sharpestOf(across), sharpestOf(down)].filter(
    (edge) => edge !== null,
  );
  return known.length > 0 ? Math.min(...known) : null;
}
