import type { Size, Spot } from "@shikanime-studio/images";
import type { Blemish } from "@shikanime-studio/people";
import type { Point } from "../photos/zoom";
import { outlineOf, spotPieces } from "@shikanime-studio/images";
import { isFarther, round } from "../masks/brush";

/** Covering blemishes, as data. Places are fractions of the photo. */

/**
 * What a spot does: heal keeps the texture of a clean place, copy its colors as
 * well, and remove covers an object with many places at once.
 */
export const SpotKinds = ["heal", "copy", "remove"] as const;
export type SpotKind = (typeof SpotKinds)[number];

/** How the next spot is made. */
export interface SpotTool {
  readonly size: number;
  readonly kind: SpotKind;
}
export const defaultSpot: SpotTool = { size: 0.02, kind: "heal" };

export const kindOf = ({ clone, fill }: Spot): SpotKind =>
  fill ? "remove" : clone ? "copy" : "heal";

export type Rgb = readonly [number, number, number];
/** The color of the photo at a place, or `null` where it does not show. */
export type ColorReader = (at: Point) => Rgb | null;

/** Reads a whole picture by place. */
export const colorsOf =
  ({ width, height, data }: Blemish.Picture): ColorReader =>
  ({ x, y }) => {
    if (x < 0 || y < 0 || x >= 1 || y >= 1) return null;
    const first = (Math.floor(y * height) * width + Math.floor(x * width)) * 4;
    return [data[first]!, data[first + 1]!, data[first + 2]!];
  };

/** What there is to cover: round, or as long as the stroke that painted it. */
export type SpotShape = Pick<Spot, "size" | "path">;

const Directions = 12;
/** How far away to look for a clean place, in radii: near, but not touching. */
const Distances = [2.5, 4, 6, 9, 14, 20, 30];
/** How many of those to compare in each direction. */
const Tries = 2;
/** Places around a shape, and within it, whose colors are compared. */
const Samples = 48;

const around = (count: number): Point[] =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i * 2 * Math.PI) / count;
    return { x: Math.cos(angle), y: Math.sin(angle) };
  });

/** The places of a path, which are seen from the first of them. */
const offsetsOf = ({ path = [] }: SpotShape): Point[] => [
  { x: 0, y: 0 },
  ...Array.from({ length: path.length / 2 }, (_, i) => ({
    x: path[i * 2]!,
    y: path[i * 2 + 1]!,
  })),
];

/** The nearest place at which all of a shape is on the photo. */
export function keepOn(place: Point, shape: SpotShape, photo: Size): Point {
  const offsets = offsetsOf(shape);
  const within = (axis: "x" | "y", radius: number) => {
    const values = offsets.map((offset) => offset[axis]);
    const least = radius - Math.min(...values);
    const most = 1 - radius - Math.max(...values);
    // Larger than the photo: as much on one side as on the other.
    if (least > most) return (least + most) / 2;
    return Math.min(Math.max(place[axis], least), most);
  };
  return {
    x: within("x", (shape.size * photo.height) / photo.width),
    y: within("y", shape.size),
  };
}

/** Some of a list, evenly spread. */
const some = <A>(list: readonly A[], count: number): readonly A[] =>
  list.length <= count
    ? list
    : Array.from(
        { length: count },
        (_, i) => list[Math.floor((i * list.length) / count)]!,
      );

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

/** A spot at the start of the photo: its points, and the lines around them. */
interface Mark {
  readonly shape: SpotShape;
  readonly photo: Size;
  readonly aspect: number;
  readonly points: readonly Point[];
  readonly lines: ReturnType<typeof spotPieces>;
}

const markOf = (shape: SpotShape, photo: Size): Mark => ({
  shape,
  photo,
  aspect: photo.width / photo.height,
  points: offsetsOf(shape),
  lines: spotPieces(
    { ...shape, x: 0, y: 0, fromX: 0, fromY: 0, clone: false },
    photo,
  ),
});

/** Places around it, to compare with those around another place. */
const edgeOf = ({ shape, aspect, lines }: Mark): readonly Point[] =>
  some(outlineOf(lines, shape.size * 1.2).places, Samples).map(
    ({ at: [x, y] }) => ({ x: x / aspect, y }),
  );

/** Places in it, which should not be another blemish. */
const insideOf = ({ shape, aspect, points }: Mark): readonly Point[] => [
  ...some(points, Samples),
  ...some(points, Samples / Directions).flatMap(({ x, y }) =>
    around(Directions).map((by) => ({
      x: x + (by.x * shape.size * 0.6) / aspect,
      y: y + by.y * shape.size * 0.6,
    })),
  ),
];

/** Places nearby which it does not reach, the nearest in each direction. */
function candidatesFor(
  { shape: { size }, aspect, points, lines }: Mark,
  at: Point,
): readonly Point[] {
  const isApart = (by: Point) =>
    points.every((point) => {
      const moved = { x: (point.x + by.x) * aspect, y: point.y + by.y };
      return lines.every(
        ({ start, end }) => distanceTo(moved, start, end) >= 2 * size,
      );
    });
  return around(Directions).flatMap((by) =>
    Distances.map((distance) => ({
      x: (by.x * distance * size) / aspect,
      y: by.y * distance * size,
    }))
      .filter(isApart)
      .map(({ x, y }) => ({ x: at.x + x, y: at.y + y }))
      .slice(0, Tries),
  );
}

/** Whether all of it is on the photo there. */
function isOn(place: Point, { shape, photo }: Mark): boolean {
  const kept = keepOn(place, shape, photo);
  return Math.hypot(kept.x - place.x, kept.y - place.y) < 1e-9;
}

/** A place near the blemish that looks like what is around it. */
export function chooseSource(
  at: Point,
  shape: SpotShape,
  photo: Size,
  colorAt: ColorReader,
): Point {
  const mark = markOf(shape, photo);
  const [edge, within] = [edgeOf(mark), insideOf(mark)];
  const colorsAt = (place: Point, places: readonly Point[]) =>
    places.map(({ x, y }) => colorAt({ x: place.x + x, y: place.y + y }));
  const wanted = colorsAt(at, edge);
  const costOf = (place: Point) => {
    const colors = colorsAt(place, within);
    return (
      difference(wanted, colorsAt(place, edge)) +
      // Another blemish would be no better.
      difference(Array.from(colors).fill(colors[0]!), colors)
    );
  };
  const candidates = candidatesFor(mark, at);
  const [best] = candidates
    .filter((place) => isOn(place, mark))
    .map((place) => ({ place, cost: costOf(place) }))
    .sort((a, b) => a.cost - b.cost);
  return best?.place ?? keepOn(candidates[0] ?? at, shape, photo);
}

/** How far a place is from a straight line between two others. */
function distanceTo(at: Point, start: Point, end: Point): number {
  const [x, y] = [end.x - start.x, end.y - start.y];
  const [across, down] = [at.x - start.x, at.y - start.y];
  const along = (across * x + down * y) / Math.max(x * x + y * y, 1e-20);
  const nearest = Math.min(Math.max(along, 0), 1);
  return Math.hypot(across - x * nearest, down - y * nearest);
}

/** A stroke, on to these places. It does not leave the photo. */
export function extendStroke(
  stroke: readonly [Point, ...Point[]],
  places: readonly Point[],
  size: number,
  photo: Size,
): readonly [Point, ...Point[]] {
  const longer: [Point, ...Point[]] = [...stroke];
  const within = (value: number) => Math.min(Math.max(value, 0), 1);
  for (const place of places) {
    const at = { x: within(place.x), y: within(place.y) };
    if (isFarther(longer.at(-1)!, at, size, photo)) longer.push(at);
  }
  return longer;
}

/** A path with fewer places, none further off than this. */
export function simplify(path: readonly Point[], most: number): Point[] {
  const [first, last] = [path[0], path.at(-1)];
  if (!first || !last || path.length < 3) return [...path];
  let [worst, index] = [-1, 0];
  path.slice(1, -1).forEach((at, i) => {
    const away = distanceTo(at, first, last);
    if (away > worst) [worst, index] = [away, i + 1];
  });
  if (worst <= most) return [first, last];
  return [
    ...simplify(path.slice(0, index + 1), most).slice(0, -1),
    ...simplify(path.slice(index), most),
  ];
}

/** Part of the radius that a path may be off after it was made shorter. */
const PathSlack = 0.1;

/** What was painted over, and where that begins. */
export type PlacedShape = SpotShape & Point;

/** What is under a stroke, or a round place when it stays where it is. */
export function shapeOf(
  stroke: readonly [Point, ...Point[]],
  size: number,
  photo: Size,
): PlacedShape {
  const aspect = photo.width / photo.height;
  const [at] = stroke;
  const places = simplify(
    stroke.map(({ x, y }) => ({ x: (x - at.x) * aspect, y: y - at.y })),
    size * PathSlack,
  );
  const path = places
    .slice(1)
    .flatMap(({ x, y }) => [round(x / aspect), round(y)]);
  return { x: at.x, y: at.y, size, ...(path.length > 0 && { path }) };
}

/** Cover what is under a stroke with a place that looks like it. */
export function newSpot(
  stroke: readonly [Point, ...Point[]],
  { size, clone }: Pick<Spot, "size" | "clone">,
  photo: Size,
  colorAt: ColorReader,
): Spot {
  const shape = shapeOf(stroke, size, photo);
  const from = chooseSource(shape, shape, photo, colorAt);
  return { ...shape, clone, fromX: from.x, fromY: from.y };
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
    const { x, y } = keepOn(from, next, photo);
    return { ...next, fromX: x, fromY: y };
  });

/**
 * Spots that cover blemishes, without those that a spot is on already. A
 * blemish next to another is not covered with it.
 */
export function spotsFor(
  blemishes: readonly Blemish.Blemish[],
  spots: readonly Spot[],
  photo: Size,
  colorAt: ColorReader,
): Spot[] {
  const aspect = photo.width / photo.height;
  const isOn = (place: Point, size: number, { x, y, size: other }: SpotPlace) =>
    Math.hypot((place.x - x) * aspect, place.y - y) < size + other;
  const covered = spots.flatMap((spot) =>
    offsetsOf(spot).map(({ x, y }) => ({
      ...{ x: spot.x + x, y: spot.y + y },
      size: spot.size,
    })),
  );
  const clear: ColorReader = (at) =>
    blemishes.some((one) => isOn(at, 0, one)) ? null : colorAt(at);
  return blemishes
    .filter((one) => !covered.some((spot) => isOn(one, 0, spot)))
    .map((one) =>
      newSpot([one], { size: one.size, clone: false }, photo, (at) =>
        isOn(at, 0, one) ? colorAt(at) : clear(at),
      ),
    );
}

type SpotPlace = Point & Pick<Spot, "size">;
