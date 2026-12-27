import type { Axis, Line, Part, Side, Space, Spot } from "./grid";
import type { PanelSpot } from "./panels";
import { axisOf, frontOf, holdsPhoto, panelsIn, spacesIn } from "./grid";

/** From a grid to what is where on screen, and from there back to a spot. */

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}
export interface Point {
  readonly x: number;
  readonly y: number;
}

/** The line between two parts. */
const Edge = 1;
/** The title of a panel, which is left of it when it folds in a column. */
export const BarHeight = 28;
/** Room for a column of icons, which is left of it when it folds in a row. */
export const StripWidth = 40;
/** What the part that takes the rest is left with, at least. */
const LeastRest = 0.35;

export const LeastSize: Readonly<Record<Axis, number>> = {
  row: 180,
  column: 80,
};

/** How a space is drawn: as it is, or folded to its title or its icons. */
export type Look = "open" | "bar" | "strip";

export interface PlacedSpace {
  readonly space: Space;
  readonly box: Box;
  readonly look: Look;
}

/** The line between two parts, which resizes one of them. */
export interface PlacedEdge {
  readonly axis: Axis;
  readonly box: Box;
  /** The panels of the part that it resizes. */
  readonly ids: readonly string[];
  /** Whether that is the part after it. */
  readonly isReversed: boolean;
  readonly size: number;
  readonly isFolded: boolean;
}

export interface Placed {
  readonly photo: Box;
  readonly spaces: readonly PlacedSpace[];
  readonly edges: readonly PlacedEdge[];
}

export interface Measures {
  readonly panel: (id: string) => PanelSpot | undefined;
  readonly isFolded: (space: Space) => boolean;
}

/** Whether nothing of a part is open. */
const isShut = (part: Part, { isFolded }: Measures): boolean =>
  !holdsPhoto(part) && spacesIn(part).every(isFolded);

const largest = (
  part: Part,
  { panel }: Measures,
  of: "width" | "height" | "stretch",
): number => Math.max(...panelsIn(part).map((id) => panel(id)?.[of] ?? 0));

/** The part of a line that takes the room that the others leave. */
function restOf(parts: readonly Part[], measures: Measures): Part | undefined {
  const withPhoto = parts.find(holdsPhoto);
  if (withPhoto) return withPhoto;
  const open = parts.filter((part) => !isShut(part, measures));
  const [first, ...others] = open;
  if (!first) return undefined;
  return others.reduce(
    (best, part) =>
      largest(part, measures, "stretch") > largest(best, measures, "stretch")
        ? part
        : best,
    first,
  );
}

/** How long each part of a line is. Together, with the edges, they fill it. */
function lengthsOf(
  { axis, parts }: Line,
  room: number,
  measures: Measures,
): readonly number[] {
  const rest = restOf(parts, measures);
  const wanted = parts.map((part) => {
    if (part === rest || part._tag === "photo") return 0;
    if (isShut(part, measures)) return axis === "row" ? StripWidth : BarHeight;
    const usual = largest(part, measures, axis === "row" ? "width" : "height");
    return Math.max(LeastSize[axis], part.size ?? usual);
  });
  const free = Math.max(0, room - Edge * (parts.length - 1));
  const sum = wanted.reduce((all, one) => all + one, 0);
  const most = rest ? free * (1 - LeastRest) : free;
  // In a small window all give way, and what they were asked to be is kept.
  const scale = sum > most ? most / sum : 1;
  const lengths = wanted.map((one) => one * scale);
  const left = free - lengths.reduce((all, one) => all + one, 0);
  return lengths.map((one, i) => (parts[i] === rest ? left : one));
}

const none: Placed = {
  photo: { left: 0, top: 0, width: 0, height: 0 },
  ...{ spaces: [], edges: [] },
};

/** Where everything of a grid is in a box. Nothing overlaps, and no gaps. */
export function placeIn(
  part: Part,
  box: Box,
  measures: Measures,
  look: Look = "open",
): Placed {
  if (part._tag === "photo") return { ...none, photo: box };
  if (part._tag === "space") {
    const own = measures.isFolded(part) ? look : "open";
    return { ...none, spaces: [{ space: part, box, look: own }] };
  }
  const { axis, parts } = part;
  const isRow = axis === "row";
  const isFolded = isShut(part, measures);
  // What is folded as a whole shares the one bar or strip that is left of it.
  const lengths = isFolded
    ? shares(parts, isRow ? box.width : box.height)
    : lengthsOf(part, isRow ? box.width : box.height, measures);
  const rest = restOf(parts, measures);
  const restAt = rest ? parts.indexOf(rest) : parts.length;

  let at = isRow ? box.left : box.top;
  return parts.reduce<Placed>((all, one, i) => {
    const length = lengths[i] ?? 0;
    const boxAt = (start: number, size: number): Box =>
      isRow
        ? { ...box, left: start, width: size }
        : { ...box, top: start, height: size };
    const inner = placeIn(
      one,
      boxAt(at, length),
      measures,
      isFolded ? look : isRow ? "strip" : "bar",
    );
    at += length;
    const isLast = i === parts.length - 1;
    const isReversed = i >= restAt;
    const resized = parts[isReversed ? i + 1 : i];
    const edge: readonly PlacedEdge[] =
      isLast || isFolded || !resized
        ? []
        : [
            {
              ...{ axis, box: boxAt(at, Edge), isReversed },
              ids: panelsIn(resized),
              size: lengths[isReversed ? i + 1 : i] ?? 0,
              isFolded: isShut(resized, measures),
            },
          ];
    if (!isFolded) at += Edge;
    return {
      photo: holdsPhoto(one) ? inner.photo : all.photo,
      spaces: [...all.spaces, ...inner.spaces],
      edges: [...all.edges, ...inner.edges, ...edge],
    };
  }, none);
}

/** By how many panels each has, so that every icon has the same room. */
function shares(parts: readonly Part[], room: number): readonly number[] {
  const counts = parts.map((part) => panelsIn(part).length);
  const all = counts.reduce((sum, one) => sum + one, 0);
  return counts.map((one) => (room * one) / all);
}

const inside = ({ x, y }: Point, { left, top, width, height }: Box) =>
  x >= left && x < left + width && y >= top && y < top + height;

/** This close to a side of the grid, a panel goes along all of it. */
const AlongWithin = 16;
/** This much of a box, from each side, is for what goes next to it. */
const BesideWithin = 0.3;

/** How far a point is from each side of a box, as a part of its size. */
const nearest = ({ x, y }: Point, box: Box): readonly [Side, number] => {
  const across = (x - box.left) / box.width;
  const down = (y - box.top) / box.height;
  const sides: ReadonlyArray<readonly [Side, number]> = [
    ["left", across],
    ["right", 1 - across],
    ["top", down],
    ["bottom", 1 - down],
  ];
  return sides.reduce((best, one) => (one[1] < best[1] ? one : best));
};

/** Half of a box, at one of its sides. */
export const halfOf = (box: Box, side: Side, part = 0.5): Box => {
  const width = axisOf(side) === "row" ? box.width * part : box.width;
  const height = axisOf(side) === "row" ? box.height : box.height * part;
  return {
    left: side === "right" ? box.left + box.width - width : box.left,
    top: side === "bottom" ? box.top + box.height - height : box.top,
    ...{ width, height },
  };
};

export interface Target {
  readonly spot: Spot;
  /** Where to show that it goes there. */
  readonly mark: Box;
}

/** Where a panel goes that is let go at a point, or null for nowhere. */
export function targetAt(
  point: Point,
  area: Box,
  { photo, spaces }: Placed,
): Target | null {
  if (!inside(point, area)) return null;
  const sides = {
    left: point.x - area.left,
    right: area.left + area.width - point.x,
    bottom: area.top + area.height - point.y,
  };
  for (const side of ["left", "right", "bottom"] as const) {
    if (sides[side] < AlongWithin) {
      return { spot: { _tag: "along", side }, mark: halfOf(area, side, 0.2) };
    }
  }
  if (inside(point, photo)) {
    const [side, distance] = nearest(point, photo);
    if (distance > BesideWithin) return null;
    const spot = { _tag: "beside", panel: null, side } as const;
    return { spot, mark: halfOf(photo, side, 0.3) };
  }
  const found = spaces.find(({ box }) => inside(point, box));
  const panel = found && frontOf(found.space);
  if (!found || panel === undefined) return null;
  const { box, look } = found;
  const [side, distance] = nearest(point, box);
  const isOnTitle = point.y < box.top + BarHeight;
  return look !== "open" || isOnTitle || distance > BesideWithin
    ? { spot: { _tag: "with", panel }, mark: box }
    : { spot: { _tag: "beside", panel, side }, mark: halfOf(box, side) };
}
