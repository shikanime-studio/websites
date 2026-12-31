import type { PanelSpot } from "./panels";
import { Schema } from "effect";
import {
  comparePanels,
  heirsOf,
  PreviewId,
  startsAsTab,
  startsWithin,
} from "./panels";

/**
 * Where the panels are, as data. The grid is lines in lines: a row holds
 * columns, and those hold rows. At the ends are spaces, each with one or more
 * panels as tabs. Which panels there are is an open list, so nothing here knows
 * any of them by name, but for the preview, which is always in it.
 */

export const Sides = ["left", "right", "top", "bottom"] as const;
export type Side = (typeof Sides)[number];

export type Axis = "row" | "column";

/** Along the line that a part is in, in pixels, once it was resized. */
const Size = Schema.optional(
  Schema.Finite.check(Schema.isGreaterThan(0), Schema.isLessThan(10_000)),
);

/** Panels that share a space, of which one is in front. */
export const SpaceSchema = Schema.TaggedStruct("space", {
  panels: Schema.Array(Schema.String),
  front: Schema.optional(Schema.String),
  /** Without it, that depends on how much room the window has. */
  isFolded: Schema.optional(Schema.Boolean),
  size: Size,
});
export type Space = typeof SpaceSchema.Type;

export interface Line {
  readonly _tag: "line";
  readonly axis: Axis;
  readonly parts: readonly Part[];
  readonly size?: number | undefined;
}
export type Part = Space | Line;

/** A line of parts that are read with a schema of their own. */
export const lineSchema = <Stored>(part: () => Schema.Codec<Stored>) =>
  Schema.TaggedStruct("line", {
    axis: Schema.Literals(["row", "column"]),
    parts: Schema.Array(Schema.suspend(part)),
    size: Size,
  });

/** A grid as it is stored. `mend` makes it whole, whatever was changed in it. */
export const PartSchema: Schema.Codec<Part> = Schema.Union([
  SpaceSchema,
  lineSchema(() => PartSchema),
]);

export const previewPart: Space = { _tag: "space", panels: [PreviewId] };

export const axisOf = (side: Side): Axis =>
  side === "left" || side === "right" ? "row" : "column";
const isBefore = (side: Side) => side === "left" || side === "top";

export const spacesIn = (part: Part): readonly Space[] =>
  part._tag === "line" ? part.parts.flatMap(spacesIn) : [part];
export const panelsIn = (part: Part): readonly string[] =>
  spacesIn(part).flatMap(({ panels }) => panels);

export const holdsPreview = (part: Part): boolean =>
  panelsIn(part).includes(PreviewId);

export const spaceOf = (grid: Part, id: string): Space | undefined =>
  spacesIn(grid).find(({ panels }) => panels.includes(id));

/** The panel of a space that is seen. */
export const frontOf = ({ panels, front }: Space): string | undefined =>
  front !== undefined && panels.includes(front) ? front : panels[0];

/** The preview takes what room there is, so it is given none. */
const withSize = (part: Part, size: number | undefined): Part =>
  part._tag === "space" && holdsPreview(part) ? part : { ...part, size };

/**
 * Without what is not to be kept, and without what that leaves empty: a line
 * has two parts or more, and none that is a line the same way.
 */
function tidy(part: Part, keep: (id: string) => boolean): Part | null {
  if (part._tag === "space") {
    const panels = part.panels.filter(keep);
    return panels.length > 0 ? { ...part, panels } : null;
  }
  const { axis, size } = part;
  const parts = part.parts.flatMap((one): readonly Part[] => {
    const left = tidy(one, keep);
    if (!left) return [];
    return left._tag === "line" && left.axis === axis ? left.parts : [left];
  });
  const [only] = parts;
  if (!only) return null;
  if (parts.length > 1) return { ...part, parts };
  return withSize(only, size);
}

/** A grid with every panel in it once, and the preview, whatever was stored. */
export function mend(stored: Part): Part {
  const seen = new Set<string>();
  const isNew = (id: string) => !seen.has(id) && Boolean(seen.add(id));
  const grid = tidy(stored, isNew);
  if (!grid) return previewPart;
  return holdsPreview(grid) ? grid : besideAll(grid, previewPart, "right");
}

/** What there is to see of a grid: only some panels, and always the preview. */
export const only = (grid: Part, ids: ReadonlySet<string>): Part =>
  tidy(grid, (id) => id === PreviewId || ids.has(id)) ?? previewPart;

/** Two parts next to each other, in place of one that had this size. */
const lineOf = (
  part: Part,
  added: Part,
  side: Side,
  size?: number | undefined,
): Line => ({
  _tag: "line",
  axis: axisOf(side),
  parts: isBefore(side) ? [added, part] : [part, added],
  size,
});

/** Put a part along a whole side of the grid. */
function besideAll(grid: Part, added: Part, side: Side): Part {
  if (grid._tag !== "line" || grid.axis !== axisOf(side)) {
    return lineOf(grid, added, side);
  }
  const { parts } = grid;
  return {
    ...grid,
    parts: isBefore(side) ? [added, ...parts] : [...parts, added],
  };
}

/** Put a part next to the one that is looked for, in the line it is in. */
function beside(
  grid: Part,
  isSought: (part: Part) => boolean,
  added: Part,
  side: Side,
): Part {
  if (grid._tag !== "line") {
    return isSought(grid) ? lineOf(grid, added, side) : grid;
  }
  const isAlong = grid.axis === axisOf(side);
  const parts = grid.parts.flatMap((part): readonly Part[] => {
    if (part._tag === "line") return [beside(part, isSought, added, side)];
    if (!isSought(part)) return [part];
    if (isAlong) return isBefore(side) ? [added, part] : [part, added];
    return [lineOf(withSize(part, undefined), added, side, part.size)];
  });
  return { ...grid, parts };
}

const mapSpaces = (part: Part, change: (space: Space) => Space): Part => {
  if (part._tag === "space") return change(part);
  return { ...part, parts: part.parts.map((one) => mapSpaces(one, change)) };
};

/** Where a panel can go. */
export type Spot =
  /** Into the space of another one, in front. Last of its tabs, or next to it. */
  | {
      readonly _tag: "with";
      readonly panel: string;
      readonly at?: "before" | "after" | undefined;
    }
  /** Next to the space of another one. */
  | {
      readonly _tag: "beside";
      readonly panel: string;
      readonly side: Side;
    }
  /** Along a whole side of the grid. */
  | { readonly _tag: "along"; readonly side: Side };

/** Take panels out of the grid, but for the preview. */
export const take = (grid: Part, ids: readonly string[]): Part =>
  tidy(grid, (one) => one === PreviewId || !ids.includes(one)) ?? previewPart;

/** Tabs with others among them: next to one of them, or as the last. */
function amongTabs(
  tabs: readonly string[],
  ids: readonly string[],
  { panel, at }: Extract<Spot, { _tag: "with" }>,
): readonly string[] {
  if (at === undefined) return [...tabs, ...ids];
  const index = tabs.indexOf(panel) + (at === "after" ? 1 : 0);
  return [...tabs.slice(0, index), ...ids, ...tabs.slice(index)];
}

type Some = readonly [string, ...string[]];
const isSome = (ids: readonly string[]): ids is Some => ids.length > 0;

/** The panel that a spot is next to, and undefined where there is no such spot. */
function anchorOf(
  grid: Part,
  ids: Some,
  spot: Exclude<Spot, { _tag: "along" }>,
): string | undefined {
  const { panel, _tag } = spot;
  if (!ids.includes(panel)) return spaceOf(grid, panel) && panel;
  // Next to their own space, they leave the others in that.
  const own = _tag === "beside" ? spaceOf(grid, ids[0]) : undefined;
  return own?.panels.find((other) => !ids.includes(other));
}

/** The one that is seen of panels that move: as before, or the first. */
function frontAmong(grid: Part, ids: Some): string {
  const [first] = ids;
  const from = spaceOf(grid, first);
  const seen = from && frontOf(from);
  return seen !== undefined && ids.includes(seen) ? seen : first;
}

/**
 * Move panels, or put in some that are new. They share a space there, and the
 * others stay as they are.
 */
export function put(grid: Part, ids: readonly string[], spot: Spot): Part {
  const rest = tidy(grid, (one) => !ids.includes(one));
  // There is nothing to move, or to be next to.
  if (!isSome(ids) || !rest) return grid;
  const now = { front: frontAmong(grid, ids), isFolded: false };
  const added: Space = { _tag: "space", panels: ids, ...now };
  if (spot._tag === "along") return besideAll(rest, added, spot.side);

  const anchor = anchorOf(grid, ids, spot);
  if (anchor === undefined) return grid;
  const isSought = (part: Part) =>
    part._tag === "space" && part.panels.includes(anchor);
  if (spot._tag === "beside") return beside(rest, isSought, added, spot.side);
  return mapSpaces(rest, (space) =>
    isSought(space)
      ? { ...space, panels: amongTabs(space.panels, ids, spot), ...now }
      : space,
  );
}

/** Fold the spaces of these panels, or unfold them. That of the preview stays. */
export const fold = (
  grid: Part,
  ids: readonly string[],
  isFolded: boolean,
): Part =>
  mapSpaces(grid, (space) =>
    space.panels.some((id) => ids.includes(id)) && !holdsPreview(space)
      ? { ...space, isFolded }
      : space,
  );

/** Have a panel seen: in front of its space, and that unfolded. */
export const reveal = (grid: Part, id: string): Part =>
  mapSpaces(grid, (space) =>
    space.panels.includes(id)
      ? { ...space, front: id, isFolded: false }
      : space,
  );

/**
 * Resize the part that has these panels, of those that are seen, along a line.
 * When there are several within each other, it is the outermost.
 */
export function resize(
  grid: Part,
  {
    ids,
    axis,
    size,
  }: {
    readonly ids: readonly string[];
    readonly axis: Axis;
    readonly size: number;
  },
  isSeen: (id: string) => boolean,
): Part {
  if (grid._tag !== "line") return grid;
  const isIt = (part: Part) => {
    const seen = panelsIn(part).filter(isSeen);
    return (
      !holdsPreview(part) &&
      seen.length === ids.length &&
      seen.every((id) => ids.includes(id))
    );
  };
  return {
    ...grid,
    parts: grid.parts.map((part) =>
      grid.axis === axis && isIt(part)
        ? withSize(part, size)
        : resize(part, { ids, axis, size }, isSeen),
    ),
  };
}

/** With what the panels of an earlier app were split into, in their place. */
export const succeed = (grid: Part, panels: readonly PanelSpot[]): Part =>
  mapSpaces(grid, (space) => ({
    ...space,
    panels: space.panels.flatMap((id) => heirsOf(id, panels)),
    ...(space.front !== undefined && {
      front: heirsOf(space.front, panels)[0],
    }),
  }));

/** Where a panel starts: by the last that starts there too, if there is one. */
function firstSpot(
  grid: Part,
  { side }: PanelSpot,
  panels: readonly PanelSpot[],
): Spot {
  const near = panels
    .filter((other) => other.side === side && other.id !== PreviewId)
    .filter((other) => spaceOf(grid, other.id))
    .sort(comparePanels)
    .at(-1);
  const isAtSide = axisOf(side) === "row";
  if (near) {
    const below = isAtSide ? "bottom" : side;
    return { _tag: "beside", panel: near.id, side: below };
  }
  return isAtSide
    ? { _tag: "along", side }
    : { _tag: "beside", panel: PreviewId, side };
}

/** Nobody asked for it, so whether it is folded is for the window to say. */
const putFirst = (
  grid: Part,
  panel: PanelSpot,
  panels: readonly PanelSpot[],
): Part =>
  mapSpaces(put(grid, [panel.id], firstSpot(grid, panel, panels)), (space) =>
    space.panels.includes(panel.id) ? { ...space, isFolded: undefined } : space,
  );

/** Put a panel behind the one that it starts as a tab of. */
const putBehind = (grid: Part, { id, tabOf = id }: PanelSpot): Part =>
  mapSpaces(grid, (space) =>
    space.panels.includes(tabOf)
      ? {
          ...space,
          // It may name a panel that is gone, which can be this one.
          ...(space.front !== undefined && { front: frontOf(space) }),
          panels: [...space.panels, id],
        }
      : space,
  );

/**
 * Put in the panels that are not there: as a tab of the one that they say, or
 * by the last that starts there too.
 */
export function complete(grid: Part, panels: readonly PanelSpot[]): Part {
  const missing = panels
    .filter(({ id }) => !spaceOf(grid, id))
    .filter((panel) => !startsWithin(panel, panels))
    .sort(comparePanels);
  const isTab = (panel: PanelSpot) => startsAsTab(panel, panels);
  const placed = missing
    .filter((panel) => !isTab(panel))
    .reduce((all, panel) => putFirst(all, panel, panels), grid);
  return missing.filter(isTab).reduce(putBehind, placed);
}
