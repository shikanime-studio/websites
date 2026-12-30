import type { SavedLayout, Settings } from "../settings";
import type { Axis, Part, Spot, StoredPart } from "./grid";
import type { Panel } from "./panel-atoms";
import type { ReadyLayout } from "./ready-layouts";
import type { EditGroup } from "./workspaces";
import { Equal } from "effect";
import { make, writable } from "effect/reactivity/Atom";
import { placesAtom } from "../plugins/plugin-atoms";
import { settingActionAtom, settingsAtom } from "../settings";
import {
  complete,
  fold,
  fromDocks,
  fromStored,
  frontOf,
  mend,
  previewPart,
  put,
  resize,
  reveal,
  spaceOf,
  succeed,
  take,
} from "./grid";
import { allPanelsAtom } from "./group-atoms";
import { heirsOf, isIn } from "./panels";
import { readyLayouts } from "./ready-layouts";
import { frameToolAtom } from "./workspace-atoms";

const inPlace = (panels: readonly Panel[], place: string): readonly Panel[] =>
  panels.filter((panel) => isIn(panel, place));

/** What was stored, with the panels that are new since then. */
const whole = (stored: StoredPart, here: readonly Panel[]): Part =>
  complete(mend(succeed(fromStored(stored), here)), here);

/** The grid of a place: as it is stored, with what is new since then. */
export function gridOf(
  { layouts, arrangement, panels: shown = {} }: Settings,
  panels: readonly Panel[],
  place: string,
): Part {
  const here = inPlace(panels, place);
  const stored = layouts?.[place];
  if (stored) return whole(stored, here);

  // Before there was a grid, there was one arrangement for all places.
  const docks = arrangement ?? { left: [], right: [], bottom: [] };
  return Object.entries(shown).reduce(
    (one, [id, isShown]) => fold(one, heirsOf(id, here), !isShown),
    whole(fromDocks(docks), here),
  );
}

/** The panel that a panel is seen in: itself, unless it is within another. */
export const holderOf = (
  grid: Part,
  { id, within }: { readonly id: string; readonly within?: string },
): string => (within !== undefined && !spaceOf(grid, id) ? within : id);

export type LayoutAction = { readonly place: string } & (
  | {
      readonly _tag: "fold";
      readonly ids: readonly string[];
      readonly isFolded: boolean;
    }
  /** Have a panel seen, or the one that it is within. */
  | { readonly _tag: "reveal"; readonly id: string }
  /** To a space that they share from then on. */
  | {
      readonly _tag: "move";
      readonly ids: readonly string[];
      readonly spot: Spot;
    }
  | {
      readonly _tag: "resize";
      readonly ids: readonly string[];
      readonly axis: Axis;
      readonly size: number;
      /** The panels that there are to see, as those that are resized are. */
      readonly seen: readonly string[];
    }
  | { readonly _tag: "putBack"; readonly id: string }
  | { readonly _tag: "reset" }
  /** Go back to a layout that was saved. */
  | { readonly _tag: "use"; readonly name: string }
  /** Take one that Fade comes with. */
  | { readonly _tag: "ready"; readonly id: string }
);

const byPlace = <A>(
  places: readonly { readonly id: string }[],
  of: (place: string) => A,
): Readonly<Record<string, A>> =>
  Object.fromEntries(places.map(({ id }) => [id, of(id)]));

const layoutsAtom = make((get) => {
  const settings = get(settingsAtom);
  const panels = get(allPanelsAtom);
  return byPlace(get(placesAtom), (place) => gridOf(settings, panels, place));
});

function change(
  grid: Part,
  action: LayoutAction,
  panels: readonly Panel[],
  saved: readonly SavedLayout[],
): Part {
  switch (action._tag) {
    case "fold":
      return fold(grid, action.ids, action.isFolded);
    case "reveal": {
      const sought = panels.find(({ id }) => id === action.id);
      return sought ? reveal(grid, holderOf(grid, sought)) : grid;
    }
    case "move":
      return put(grid, action.ids, action.spot);
    case "resize":
      return resize(grid, action, (id) => action.seen.includes(id));
    case "putBack": {
      const host = panels.find(({ id }) => id === action.id)?.within;
      const without = take(grid, [action.id]);
      return host === undefined ? without : reveal(without, host);
    }
    case "reset":
      return previewPart;
    case "use": {
      const used = saved.find(({ name }) => name === action.name);
      return used ? fromStored(used.grid) : grid;
    }
    case "ready":
      return (
        readyLayouts.find(
          ({ id, place }) => id === action.id && place === action.place,
        )?.grid ?? grid
      );
  }
}

/** The panel with the buttons that end a crop, healing or shaping. */
const FrameGroup: EditGroup = "frame";

/** Whether that is in front, and not folded away by hand. */
function hasFrameTools(grid: Part, panels: readonly Panel[]): boolean {
  const frame = panels.find(({ id }) => id === FrameGroup);
  if (!frame) return true;
  const holder = holderOf(grid, frame);
  const space = spaceOf(grid, holder);
  if (!space || space.isFolded === true) return false;
  return frontOf(space) === holder;
}

/**
 * Every change of a layout goes through here, over what is there by then, so
 * that two in a row both count.
 */
export const layoutAtom = writable(
  (get) => get(layoutsAtom),
  (ctx, action: LayoutAction) => {
    const { place } = action;
    const panels = ctx.get(allPanelsAtom);
    const before = gridOf(ctx.get(settingsAtom), panels, place);
    const saved = ctx.get(settingsAtom).savedLayouts?.[place] ?? [];
    const after = change(before, action, panels, saved);
    ctx.set(settingActionAtom, {
      _tag: "set",
      id: "layouts",
      value: { ...ctx.get(settingsAtom).layouts, [place]: after },
    });
    if (
      place === "edit" &&
      hasFrameTools(before, panels) &&
      !hasFrameTools(gridOf(ctx.get(settingsAtom), panels, place), panels)
    ) {
      ctx.set(frameToolAtom, null);
    }
  },
);

/** A layout to choose, and whether the panels are like that now. */
interface LayoutChoice {
  readonly grid: Part;
  readonly isUsed: boolean;
}
export interface SavedChoice extends LayoutChoice {
  readonly name: string;
}
export interface ReadyChoice
  extends
    LayoutChoice,
    Pick<ReadyLayout, "id" | "title" | "hint" | "startsIn"> {}

export interface LayoutChoices {
  /** Where the panels start. */
  readonly own: LayoutChoice;
  /** The others that Fade comes with. */
  readonly ready: readonly ReadyChoice[];
  readonly saved: readonly SavedChoice[];
}

export type SavedLayoutAction = {
  readonly place: string;
  readonly name: string;
} & (
  | /** In place of one with that name, if there is. */
    { readonly _tag: "save" }
  | { readonly _tag: "delete" }
  /** To a name that no other one has. */
  | { readonly _tag: "rename"; readonly to: string }
);

function changeSaved(
  saved: readonly SavedLayout[],
  action: SavedLayoutAction,
  grid: Part,
): readonly SavedLayout[] {
  const { name } = action;
  const has = (sought: string) => saved.some((one) => one.name === sought);
  switch (action._tag) {
    case "delete":
      return saved.filter((one) => one.name !== name);
    case "rename":
      return has(action.to)
        ? saved
        : saved.map((one) =>
            one.name === name ? { ...one, name: action.to } : one,
          );
    case "save":
      return has(name)
        ? saved.map((one) => (one.name === name ? { name, grid } : one))
        : [...saved, { name, grid }];
  }
}

/** For each place, the layouts to choose from. To keep one moves no panel. */
export const savedLayoutsAtom = writable(
  (get): Readonly<Record<string, LayoutChoices>> => {
    const settings = get(settingsAtom);
    const panels = get(allPanelsAtom);
    return byPlace(get(placesAtom), (place) => {
      const now = gridOf(settings, panels, place);
      const here = inPlace(panels, place);
      const choice = (stored: StoredPart): LayoutChoice => {
        const grid = whole(stored, here);
        return { grid, isUsed: Equal.equals(grid, now) };
      };
      return {
        own: choice(previewPart),
        ready: readyLayouts
          .filter((one) => one.place === place)
          .map(({ id, title, hint, startsIn, grid }) => ({
            ...{ id, title, hint, startsIn },
            ...choice(grid),
          })),
        saved: (settings.savedLayouts?.[place] ?? []).map(({ name, grid }) => ({
          name,
          ...choice(grid),
        })),
      };
    });
  },
  (ctx, action: SavedLayoutAction) => {
    const { place } = action;
    const settings = ctx.get(settingsAtom);
    const { savedLayouts } = settings;
    const grid = gridOf(settings, ctx.get(allPanelsAtom), place);
    ctx.set(settingActionAtom, {
      ...{ _tag: "set", id: "savedLayouts" },
      value: {
        ...savedLayouts,
        [place]: changeSaved(savedLayouts?.[place] ?? [], action, grid),
      },
    });
  },
);

/** Whether the window to choose a layout is open. */
export const isChoosingLayoutAtom = make(false);
