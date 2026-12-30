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

/** The preview, as a Fade before it was a panel stored it. */
const PhotoSchema = Schema.TaggedStruct("photo", {});

export interface Line {
  readonly _tag: "line";
  readonly axis: Axis;
  readonly parts: readonly Part[];
  readonly size?: number | undefined;
}
export type Part = Space | Line;

/** As it is stored, which may be by another Fade. `mend` makes it whole. */
export type StoredPart =
  | Space
  | typeof PhotoSchema.Type
  | {
      readonly _tag: "line";
      readonly axis: Axis;
      readonly parts: readonly StoredPart[];
      readonly size?: number | undefined;
    };

export const PartSchema: Schema.Codec<StoredPart> = Schema.Union([
  SpaceSchema,
  PhotoSchema,
  Schema.TaggedStruct("line", {
    axis: Schema.Literals(["row", "column"]),
    parts: Schema.Array(Schema.suspend(() => PartSchema)),
    size: Size,
  }),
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

/** With the preview as the panel that it is by now. */
export const fromStored = (stored: StoredPart): Part => {
  switch (stored._tag) {
    case "photo":
      return previewPart;
    case "space":
      return stored;
    case "line":
      return { ...stored, parts: stored.parts.map(fromStored) };
  }
};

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

/**
 * Move panels, or put in some that are new. They share a space there, and the
 * others stay as they are.
 */
export function put(grid: Part, ids: readonly string[], spot: Spot): Part {
  const [first] = ids;
  if (first === undefined) return grid;
  const from = spaceOf(grid, first);
  const sought = spot._tag === "along" ? null : spot.panel;
  const isOwn = sought !== null && ids.includes(sought);
  const rest = tidy(grid, (one) => !ids.includes(one));
  // Next to their own space, they leave the others in that.
  const anchor = isOwn
    ? from?.panels.find((other) => !ids.includes(other))
    : sought;
  if (anchor === undefined || (spot._tag === "with" && isOwn)) return grid;
  if (anchor !== null && !spaceOf(grid, anchor)) return grid;
  // There is nothing to be next to.
  if (!rest) return grid;

  const seen = from && frontOf(from);
  const front = seen !== undefined && ids.includes(seen) ? seen : first;
  const added: Space = {
    _tag: "space",
    panels: ids,
    front,
    isFolded: false,
  };
  switch (spot._tag) {
    case "with":
      return mapSpaces(rest, (space) =>
        anchor !== null && space.panels.includes(anchor)
          ? {
              ...space,
              panels: amongTabs(space.panels, ids, spot),
              front,
              isFolded: false,
            }
          : space,
      );
    case "beside":
      return beside(
        rest,
        (part) =>
          part._tag === "space" &&
          anchor !== null &&
          part.panels.includes(anchor),
        added,
        spot.side,
      );
    case "along":
      return besideAll(rest, added, spot.side);
  }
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

/** With what the panels of an earlier Fade were split into, in their place. */
export const succeed = (grid: Part, panels: readonly PanelSpot[]): Part =>
  mapSpaces(grid, (space) => ({
    ...space,
    panels: space.panels.flatMap((id) => heirsOf(id, panels)),
    ...(space.front !== undefined && {
      front: heirsOf(space.front, panels)[0],
    }),
  }));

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
    .reduce((all, { id, side }) => {
      const near = panels
        .filter((other) => other.side === side && other.id !== PreviewId)
        .filter((other) => spaceOf(all, other.id))
        .sort(comparePanels)
        .at(-1);
      const spot: Spot = near
        ? {
            _tag: "beside",
            panel: near.id,
            side: axisOf(side) === "row" ? "bottom" : side,
          }
        : axisOf(side) === "row"
          ? { _tag: "along", side }
          : { _tag: "beside", panel: PreviewId, side };
      // Nobody asked for it, so whether it is folded is for the window to say.
      return mapSpaces(put(all, [id], spot), (space) =>
        space.panels.includes(id) ? { ...space, isFolded: undefined } : space,
      );
    }, grid);
  return missing
    .filter(isTab)
    .reduce(
      (all, { id, tabOf = id }) =>
        mapSpaces(all, (space) =>
          space.panels.includes(tabOf)
            ? {
                ...space,
                // It may name a panel that is gone, which can be this one.
                ...(space.front !== undefined && { front: frontOf(space) }),
                panels: [...space.panels, id],
              }
            : space,
        ),
      placed,
    );
}

/** As a Fade before the grid stored it: panels at three sides of the preview. */
export interface Docked {
  readonly left: readonly string[];
  readonly right: readonly string[];
  readonly bottom: readonly string[];
}

export function fromDocks({ left, right, bottom }: Docked): Part {
  const column = (
    ids: readonly string[],
    first: readonly Part[] = [],
  ): Part => ({
    _tag: "line",
    axis: "column",
    parts: [
      ...first,
      ...ids.map((id): Space => ({ _tag: "space", panels: [id] })),
    ],
  });
  return mend({
    _tag: "line",
    axis: "row",
    parts: [column(left), column(bottom, [previewPart]), column(right)],
  });
}
