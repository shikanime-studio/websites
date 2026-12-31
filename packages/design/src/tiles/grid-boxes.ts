import type { Axis, Line, Part, Side, Space, Spot } from "./grid";
import type { PanelSpot } from "./panels";
import { axisOf, frontOf, holdsPreview, panelsIn, spacesIn } from "./grid";
import { PreviewId } from "./panels";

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
  readonly spaces: readonly PlacedSpace[];
  readonly edges: readonly PlacedEdge[];
}

export interface Measures {
  readonly panel: (id: string) => PanelSpot | undefined;
  readonly isFolded: (space: Space) => boolean;
}

/** Whether nothing of a part is open. The preview always is. */
const isShut = (part: Part, { isFolded }: Measures): boolean =>
  !holdsPreview(part) && spacesIn(part).every(isFolded);

const largest = (
  part: Part,
  { panel }: Measures,
  of: "width" | "height" | "stretch",
): number => Math.max(...panelsIn(part).map((id) => panel(id)?.[of] ?? 0));

/** The part of a line that takes the room that the others leave. */
function restOf(parts: readonly Part[], measures: Measures): Part | undefined {
  const withPreview = parts.find(holdsPreview);
  if (withPreview) return withPreview;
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

const sum = (values: readonly number[]): number =>
  values.reduce((all, one) => all + one, 0);

/** How long each part of a line is. Together, with the edges, they fill it. */
function lengthsOf(
  { axis, parts }: Line,
  room: number,
  measures: Measures,
): readonly number[] {
  const rest = restOf(parts, measures);
  const wanted = parts.map((part) => {
    if (part === rest) return 0;
    if (isShut(part, measures)) return axis === "row" ? StripWidth : BarHeight;
    const usual = largest(part, measures, axis === "row" ? "width" : "height");
    return Math.max(LeastSize[axis], part.size ?? usual);
  });
  const free = Math.max(0, room - Edge * (parts.length - 1));
  const asked = sum(wanted);
  const most = rest ? free * (1 - LeastRest) : free;
  // In a small window all give way, and what they were asked to be is kept.
  const scale = asked > most ? most / asked : 1;
  const lengths = wanted.map((one) => one * scale);
  const left = free - sum(lengths);
  return lengths.map((one, i) => (parts[i] === rest ? left : one));
}

/** A part of a box: all across, and from somewhere on along an axis. */
const partOf = (box: Box, axis: Axis, start: number, length: number): Box =>
  axis === "row"
    ? { ...box, left: start, width: length }
    : { ...box, top: start, height: length };

/** What is folded as a whole shares the one bar or strip that is left of it. */
const foldedLengths = (
  { axis, parts }: Line,
  room: number,
  look: Look,
): readonly number[] =>
  look === "strip" && axis === "column"
    ? stacked(parts, room)
    : shares(parts, room);

/** The edge after a part. It resizes what is on the side away from the rest. */
function edgeAfter(
  { axis, parts }: Line,
  at: number,
  {
    box,
    lengths,
    measures,
  }: {
    readonly box: Box;
    readonly lengths: readonly number[];
    readonly measures: Measures;
  },
): readonly PlacedEdge[] {
  const rest = restOf(parts, measures);
  const isReversed = at >= (rest ? parts.indexOf(rest) : parts.length);
  const resizedAt = isReversed ? at + 1 : at;
  const resized = parts[resizedAt];
  if (at === parts.length - 1 || !resized) return [];
  return [
    {
      ...{ axis, box, isReversed, ids: panelsIn(resized) },
      size: lengths[resizedAt] ?? 0,
      isFolded: isShut(resized, measures),
    },
  ];
}

function placeLine(
  line: Line,
  box: Box,
  measures: Measures,
  look: Look,
): Placed {
  const { axis, parts } = line;
  const [start, room] =
    axis === "row" ? [box.left, box.width] : [box.top, box.height];
  const isFolded = isShut(line, measures);
  const lengths = isFolded
    ? foldedLengths(line, room, look)
    : lengthsOf(line, room, measures);
  const gap = isFolded ? 0 : Edge;
  const foldsTo = axis === "row" ? "strip" : "bar";
  const placed = parts.map((part, i): Placed => {
    const length = lengths[i] ?? 0;
    const at = start + sum(lengths.slice(0, i)) + gap * i;
    const own = partOf(box, axis, at, length);
    const inner = placeIn(part, own, measures, isFolded ? look : foldsTo);
    if (isFolded) return inner;
    const edgeBox = partOf(box, axis, at + length, Edge);
    const edge = edgeAfter(line, i, { box: edgeBox, lengths, measures });
    return { ...inner, edges: [...inner.edges, ...edge] };
  });
  return {
    spaces: placed.flatMap(({ spaces }) => spaces),
    edges: placed.flatMap(({ edges }) => edges),
  };
}

/** Where everything of a grid is in a box. Nothing overlaps, and no gaps. */
export function placeIn(
  part: Part,
  box: Box,
  measures: Measures,
  look: Look = "open",
): Placed {
  if (part._tag === "line") return placeLine(part, box, measures, look);
  const own = isShut(part, measures) ? look : "open";
  return { spaces: [{ space: part, box, look: own }], edges: [] };
}

/** By how many panels each has, so that every icon has the same room. */
function shares(parts: readonly Part[], room: number): readonly number[] {
  const counts = parts.map((part) => panelsIn(part).length);
  const all = sum(counts);
  return counts.map((one) => (room * one) / all);
}

/** In a column of icons: one of them, and the room after those of a space. */
const IconRoom = 32;
const GroupGap = 12;

/** Icons from the top on, close to each other. The last has what is left. */
function stacked(parts: readonly Part[], room: number): readonly number[] {
  const wanted = parts.map(
    (part) => panelsIn(part).length * IconRoom + GroupGap,
  );
  const before = sum(wanted.slice(0, -1));
  const last = wanted.at(-1) ?? 0;
  if (before + last > room) return shares(parts, room);
  return [...wanted.slice(0, -1), room - before];
}

/** Room for an icon and a name of usual length. */
const NamedWidth = 110;

/** Whether a bar can say what each of its panels is, or has icons. */
export const hasRoomForNames = (count: number, width: number): boolean =>
  width >= count * NamedWidth;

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
  /** Or back into the panel that the held one is a part of. */
  readonly spot: Spot | { readonly _tag: "within" };
  /** Where to show that it goes there. */
  readonly mark: Box;
}

/** How wide the mark between two tabs is. */
const TabMark = 4;

/** A tab among others: before or after the one that the point is on. */
export function targetAtTab({ x }: Point, panel: string, tab: Box): Target {
  const at = x < tab.left + tab.width / 2 ? "before" : "after";
  const left = at === "before" ? tab.left : tab.left + tab.width - TabMark;
  return {
    spot: { _tag: "with", panel, at },
    mark: { ...tab, left, width: TabMark },
  };
}

/** Along a whole side of the grid, from close to that. */
function targetAlong(point: Point, area: Box): Target | null {
  const far = {
    left: point.x - area.left,
    right: area.left + area.width - point.x,
    bottom: area.top + area.height - point.y,
  };
  const side = (["left", "right", "bottom"] as const).find(
    (one) => far[one] < AlongWithin,
  );
  return side
    ? { spot: { _tag: "along", side }, mark: halfOf(area, side, 0.2) }
    : null;
}

/** In the space of a panel, next to that, or back in it if it is the host. */
function targetIn(
  point: Point,
  { box, look }: PlacedSpace,
  panel: string,
  host: string | undefined,
): Target | null {
  const inSpace: Target = { spot: { _tag: "with", panel }, mark: box };
  if (look !== "open" || point.y < box.top + BarHeight) return inSpace;
  const [side, distance] = nearest(point, box);
  const isPreview = panel === PreviewId;
  if (distance <= BesideWithin) {
    const mark = halfOf(box, side, isPreview ? 0.3 : 0.5);
    return { spot: { _tag: "beside", panel, side }, mark };
  }
  // From its middle nothing moves, as a drag often ends there by accident.
  if (isPreview) return null;
  return panel === host ? { spot: { _tag: "within" }, mark: box } : inSpace;
}

/**
 * Where panels go that are let go at a point, or null for nowhere. One that is
 * a part of another, its host, goes back in there from the middle of it.
 */
export function targetAt(
  point: Point,
  area: Box,
  { spaces }: Placed,
  host?: string,
): Target | null {
  if (!inside(point, area)) return null;
  const along = targetAlong(point, area);
  if (along) return along;
  const found = spaces.find(({ box }) => inside(point, box));
  const panel = found && frontOf(found.space);
  if (!found || panel === undefined) return null;
  return targetIn(point, found, panel, host);
}

/**
 * The spaces as they are in the page, with the preview first wherever it is on
 * screen: a video stops when it is put elsewhere in the page.
 */
export const inPageOrder = (
  spaces: readonly PlacedSpace[],
): readonly PlacedSpace[] => {
  const isPreview = ({ space }: PlacedSpace) => frontOf(space) === PreviewId;
  return [
    ...spaces.filter(isPreview),
    ...spaces.filter((one) => !isPreview(one)),
  ];
};
