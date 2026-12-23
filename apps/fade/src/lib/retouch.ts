import type { Size, Spot } from "@shikanime-studio/images";
import type { Point } from "./zoom";

/** Covering blemishes, as data. Places are fractions of the photo. */

/** How the next spot is made. */
export type SpotTool = Pick<Spot, "size" | "clone">;
export const defaultSpot: SpotTool = { size: 0.02, clone: false };

export type Rgb = readonly [number, number, number];
/** The color of the photo at a place, or `null` where it does not show. */
export type ColorReader = (at: Point) => Rgb | null;

const Directions = 12;
/** How far away to look for a clean place, in radii: near, but not touching. */
const Distances = [2.5, 4];

const around = (count: number): Point[] =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i * 2 * Math.PI) / count;
    return { x: Math.cos(angle), y: Math.sin(angle) };
  });

/** A place that is this many photo heights away. */
const away = ({ x, y }: Point, by: Point, length: number, photo: Size) => ({
  x: x + (by.x * length * photo.height) / photo.width,
  y: y + by.y * length,
});

/** The nearest place at which all of a spot is on the photo. */
export function keepOn({ x, y }: Point, size: number, photo: Size): Point {
  const wide = Math.min(0.5, (size * photo.height) / photo.width);
  const high = Math.min(0.5, size);
  return {
    x: Math.min(Math.max(x, wide), 1 - wide),
    y: Math.min(Math.max(y, high), 1 - high),
  };
}

/** How little the surroundings of two places look alike, or how rough one is. */
function difference(a: readonly (Rgb | null)[], b: readonly (Rgb | null)[]) {
  const all = a.map((color, i) => {
    const other = b[i];
    // What cannot be seen is the last to be chosen.
    if (!color || !other) return 1000;
    return Math.hypot(...color.map((value, j) => value - other[j]!));
  });
  return all.reduce((sum, value) => sum + value, 0) / all.length;
}

/** A place near the blemish that looks like what is around it. */
export function chooseSource(
  at: Point,
  size: number,
  photo: Size,
  colorAt: ColorReader,
): Point {
  const ring = around(Directions);
  const edgeOf = (middle: Point, part: number) =>
    ring.map((by) => colorAt(away(middle, by, size * part, photo)));
  const wanted = edgeOf(at, 1.2);
  const candidates = Distances.flatMap((distance) =>
    ring.map((by) => away(at, by, size * distance, photo)),
  );
  const inside = candidates.filter((place) => {
    const kept = keepOn(place, size, photo);
    return kept.x === place.x && kept.y === place.y;
  });
  const costOf = (place: Point) => {
    const middle = Array.from(ring, () => colorAt(place));
    return (
      difference(wanted, edgeOf(place, 1.2)) +
      // Another blemish would be no better.
      difference(middle, edgeOf(place, 0.6))
    );
  };
  const [best] = inside
    .map((place) => ({ place, cost: costOf(place) }))
    .sort((a, b) => a.cost - b.cost);
  return best?.place ?? keepOn(candidates[0]!, size, photo);
}

export function newSpot(
  at: Point,
  { size, clone }: SpotTool,
  photo: Size,
  colorAt: ColorReader,
): Spot {
  const { x, y } = at;
  const from = chooseSource(at, size, photo, colorAt);
  return { x, y, fromX: from.x, fromY: from.y, size, clone };
}

/** One spot changed. Its source stays on the photo. */
export const patchSpot = (
  spots: readonly Spot[],
  index: number,
  patch: Partial<Spot>,
  photo: Size,
): Spot[] =>
  spots.map((spot, i) => {
    if (i !== index) return spot;
    const next = { ...spot, ...patch };
    const from = { x: next.fromX, y: next.fromY };
    const { x, y } = keepOn(from, next.size, photo);
    return { ...next, fromX: x, fromY: y };
  });
