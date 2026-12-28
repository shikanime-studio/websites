import type { PanelSpot } from "./panels";
import { Schema } from "effect";
import { comparePanels, startsWithin } from "./panels";

/**
 * Where the panels and the photo are, as data. The grid is lines in lines: a
 * row holds columns, and those hold rows. At the ends are the photo, once, and
 * spaces, each with one or more panels as tabs. Which panels there are is an
 * open list, so nothing here knows any of them by name.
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

const PhotoSchema = Schema.TaggedStruct("photo", {});
type Photo = typeof PhotoSchema.Type;

export interface Line {
  readonly _tag: "line";
  readonly axis: Axis;
  readonly parts: readonly Part[];
  readonly size?: number | undefined;
}
export type Part = Space | Photo | Line;

/** As it is stored, which may be by another Fade. `mend` makes it whole. */
export const PartSchema: Schema.Codec<Part> = Schema.Union([
  SpaceSchema,
  PhotoSchema,
  Schema.TaggedStruct("line", {
    axis: Schema.Literals(["row", "column"]),
    parts: Schema.Array(Schema.suspend(() => PartSchema)),
    size: Size,
  }),
]);

export const photoPart: Photo = { _tag: "photo" };

export const axisOf = (side: Side): Axis =>
  side === "left" || side === "right" ? "row" : "column";
const isBefore = (side: Side) => side === "left" || side === "top";

export const spacesIn = (part: Part): readonly Space[] => {
  if (part._tag === "line") return part.parts.flatMap(spacesIn);
  return part._tag === "space" ? [part] : [];
};
export const panelsIn = (part: Part): readonly string[] =>
  spacesIn(part).flatMap(({ panels }) => panels);

export const holdsPhoto = (part: Part): boolean =>
  part._tag === "photo" ||
  (part._tag === "line" && part.parts.some(holdsPhoto));

export const spaceOf = (grid: Part, id: string): Space | undefined =>
  spacesIn(grid).find(({ panels }) => panels.includes(id));

/** The panel of a space that is seen. */
export const frontOf = ({ panels, front }: Space): string | undefined =>
  front !== undefined && panels.includes(front) ? front : panels[0];

const withSize = <P extends Space | Line>(
  part: P,
  size: number | undefined,
): P => ({ ...part, size });

/**
 * Without what is not to be kept, and without what that leaves empty: a line
 * has two parts or more, and none that is a line the same way.
 */
function tidy(part: Part, keep: (id: string) => boolean): Part | null {
  if (part._tag === "photo") return part;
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
  return only._tag === "photo" ? only : withSize(only, size);
}

const everyPhotoOnce = () => {
  let isPlaced = false;
  const once = (part: Part): readonly Part[] => {
    if (part._tag === "line") {
      return [{ ...part, parts: part.parts.flatMap(once) }];
    }
    if (part._tag === "space") return [part];
    const isFirst = !isPlaced;
    isPlaced = true;
    return isFirst ? [part] : [];
  };
  return once;
};

/** A grid with the photo and every panel in it once, whatever was stored. */
export function mend(stored: Part): Part {
  const seen = new Set<string>();
  const isNew = (id: string) => !seen.has(id) && Boolean(seen.add(id));
  const [first] = everyPhotoOnce()(stored);
  const grid = first ? tidy(first, isNew) : null;
  if (!grid) return photoPart;
  return holdsPhoto(grid) ? grid : besideAll(grid, photoPart, "right");
}

/** What there is to see of a grid: only some panels, and always the photo. */
export const only = (grid: Part, ids: ReadonlySet<string>): Part =>
  tidy(grid, (id) => ids.has(id)) ?? photoPart;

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
    if (part._tag === "photo") return [lineOf(part, added, side)];
    return [lineOf(withSize(part, undefined), added, side, part.size)];
  });
  return { ...grid, parts };
}

const mapSpaces = (part: Part, change: (space: Space) => Space): Part => {
  if (part._tag === "photo") return part;
  if (part._tag === "space") return change(part);
  return { ...part, parts: part.parts.map((one) => mapSpaces(one, change)) };
};

/** Where a panel can go. */
export type Spot =
  /** Into the space of another one, in front of it. */
  | { readonly _tag: "with"; readonly panel: string }
  /** Next to the space of another one, or to the photo. */
  | {
      readonly _tag: "beside";
      readonly panel: string | null;
      readonly side: Side;
    }
  /** Along a whole side of the grid. */
  | { readonly _tag: "along"; readonly side: Side };

/** Take a panel out of the grid. */
export const take = (grid: Part, id: string): Part =>
  tidy(grid, (one) => one !== id) ?? photoPart;

/** Move a panel, or put in one that is new. The others stay as they are. */
export function put(grid: Part, id: string, spot: Spot): Part {
  const from = spaceOf(grid, id);
  const sought = spot._tag === "along" ? null : spot.panel;
  // Next to its own space, it leaves the others in that.
  const anchor =
    sought === id ? from?.panels.find((other) => other !== id) : sought;
  if (anchor === undefined || (spot._tag === "with" && sought === id)) {
    return grid;
  }
  if (anchor !== null && !spaceOf(grid, anchor)) return grid;

  const rest = take(grid, id);
  const added: Space = {
    _tag: "space",
    panels: [id],
    front: id,
    isFolded: false,
  };
  switch (spot._tag) {
    case "with":
      return mapSpaces(rest, (space) =>
        anchor !== null && space.panels.includes(anchor)
          ? {
              ...space,
              panels: [...space.panels, id],
              front: id,
              isFolded: false,
            }
          : space,
      );
    case "beside":
      return beside(
        rest,
        (part) =>
          anchor === null
            ? part._tag === "photo"
            : part._tag === "space" && part.panels.includes(anchor),
        added,
        spot.side,
      );
    case "along":
      return besideAll(rest, added, spot.side);
  }
}

/** Fold the spaces of these panels, or unfold them. */
export const fold = (
  grid: Part,
  ids: readonly string[],
  isFolded: boolean,
): Part =>
  mapSpaces(grid, (space) =>
    space.panels.some((id) => ids.includes(id))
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
      !holdsPhoto(part) &&
      seen.length === ids.length &&
      seen.every((id) => ids.includes(id))
    );
  };
  return {
    ...grid,
    parts: grid.parts.map((part) => {
      if (part._tag === "photo") return part;
      return grid.axis === axis && isIt(part)
        ? withSize(part, size)
        : resize(part, { ids, axis, size }, isSeen);
    }),
  };
}

/** Put in the panels that are not there: by the last that starts there too. */
export function complete(grid: Part, panels: readonly PanelSpot[]): Part {
  return panels
    .filter(({ id }) => !spaceOf(grid, id))
    .filter((panel) => !startsWithin(panel, panels))
    .sort(comparePanels)
    .reduce((all, { id, side }) => {
      const near = panels
        .filter((other) => other.side === side && other.id !== id)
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
          : { _tag: "beside", panel: null, side };
      // Nobody asked for it, so whether it is folded is for the window to say.
      return mapSpaces(put(all, id, spot), (space) =>
        space.panels.includes(id) ? { ...space, isFolded: undefined } : space,
      );
    }, grid);
}

/** As a Fade before the grid stored it: panels at three sides of the photo. */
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
    parts: [column(left), column(bottom, [photoPart]), column(right)],
  });
}
