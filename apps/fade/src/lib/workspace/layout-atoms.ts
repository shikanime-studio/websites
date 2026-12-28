import type { Settings } from "../settings";
import type { Axis, Part, Spot } from "./grid";
import type { Panel } from "./panel-atoms";
import type { EditGroup, Place } from "./workspaces";
import { make, writable } from "effect/reactivity/Atom";
import { panelsAtom } from "../plugins/plugin-atoms";
import { settingActionAtom, settingsAtom } from "../settings";
import {
  complete,
  fold,
  fromDocks,
  frontOf,
  mend,
  photoPart,
  put,
  resize,
  reveal,
  spaceOf,
  take,
} from "./grid";
import { frameToolAtom } from "./workspace-atoms";

const inPlace = (panels: readonly Panel[], place: Place): readonly Panel[] =>
  panels.filter(({ places }) => places.includes(place));

/** The grid of a place: as it is stored, with what is new since then. */
export function gridOf(
  { layouts, arrangement, panels: shown = {} }: Settings,
  panels: readonly Panel[],
  place: Place,
): Part {
  const here = inPlace(panels, place);
  const stored = layouts?.[place];
  if (stored) return complete(mend(stored), here);

  // Before there was a grid, there was one arrangement for all places.
  const docks = arrangement ?? { left: [], right: [], bottom: [] };
  return Object.entries(shown).reduce(
    (one, [id, isShown]) => fold(one, [id], !isShown),
    complete(fromDocks(docks), here),
  );
}

/** The panel that a panel is seen in: itself, unless it is within another. */
export const holderOf = (
  grid: Part,
  { id, within }: { readonly id: string; readonly within?: string },
): string => (within !== undefined && !spaceOf(grid, id) ? within : id);

export type LayoutAction = { readonly place: Place } & (
  | {
      readonly _tag: "fold";
      readonly ids: readonly string[];
      readonly isFolded: boolean;
    }
  /** Have a panel seen, or the one that it is within. */
  | { readonly _tag: "reveal"; readonly id: string }
  | { readonly _tag: "move"; readonly id: string; readonly spot: Spot }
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
);

const layoutsAtom = make((get) => {
  const settings = get(settingsAtom);
  const panels = get(panelsAtom);
  return {
    library: gridOf(settings, panels, "library"),
    edit: gridOf(settings, panels, "edit"),
  };
});

function change(
  grid: Part,
  action: LayoutAction,
  panels: readonly Panel[],
): Part {
  switch (action._tag) {
    case "fold":
      return fold(grid, action.ids, action.isFolded);
    case "reveal": {
      const sought = panels.find(({ id }) => id === action.id);
      return sought ? reveal(grid, holderOf(grid, sought)) : grid;
    }
    case "move":
      return put(grid, action.id, action.spot);
    case "resize":
      return resize(grid, action, (id) => action.seen.includes(id));
    case "putBack": {
      const host = panels.find(({ id }) => id === action.id)?.within;
      const without = take(grid, action.id);
      return host === undefined ? without : reveal(without, host);
    }
    case "reset":
      return photoPart;
  }
}

/** The panel with the buttons that end a crop or healing. */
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
    const panels = ctx.get(panelsAtom);
    const before = ctx.get(layoutsAtom)[place];
    const after = change(before, action, panels);
    ctx.set(settingActionAtom, {
      _tag: "set",
      id: "layouts",
      value: { ...ctx.get(settingsAtom).layouts, [place]: after },
    });
    if (
      place === "edit" &&
      hasFrameTools(before, panels) &&
      !hasFrameTools(ctx.get(layoutsAtom).edit, panels)
    ) {
      ctx.set(frameToolAtom, null);
    }
  },
);
