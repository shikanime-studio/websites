import type { Part } from "@shikanime-studio/design/tiles/grid";
import type { GridChange } from "@shikanime-studio/design/tiles/grid-changes";
import type { WriteContext } from "effect/reactivity/Atom";
import type { MessageKey } from "../../i18n/messages";
import type { SavedLayout, Settings } from "../settings";
import type { Panel } from "./panel-atoms";
import type { ReadyLayout } from "./ready-layouts";
import type { StoredPart } from "./stored-grid";
import type { EditGroup } from "./workspaces";
import {
  complete,
  frontOf,
  mend,
  previewPart,
  spaceOf,
  succeed,
} from "@shikanime-studio/design/tiles/grid";
import {
  changeGrid,
  holderOf,
} from "@shikanime-studio/design/tiles/grid-changes";
import { make, writable } from "effect/reactivity/Atom";
import { currentDeskAtom, desksAtom } from "../desks/desk-atoms";
import { placesAtom } from "../plugins/plugin-atoms";
import { settingActionAtom, settingsAtom } from "../settings";
import { allPanelsAtom } from "./group-atoms";
import { isIn } from "./panels";
import { readyLayouts } from "./ready-layouts";
import { fromStored } from "./stored-grid";
import { frameToolAtom } from "./workspace-atoms";

const inPlace = (panels: readonly Panel[], place: string): readonly Panel[] =>
  panels.filter((panel) => isIn(panel, place));

/** What was stored, with the panels that are new since then. */
const whole = (stored: StoredPart, here: readonly Panel[]): Part =>
  complete(mend(succeed(fromStored(stored), here)), here);

/** The grid of a place: as it is stored, with what is new since then. */
export function gridOf(
  { grids }: Pick<Settings, "grids">,
  panels: readonly Panel[],
  place: string,
): Part {
  const here = inPlace(panels, place);
  return whole(grids?.[place] ?? previewPart, here);
}

export type LayoutAction = { readonly place: string } & (
  | GridChange
  /** Back to where they started. */
  | { readonly _tag: "reset" }
);

const byPlace = <A>(
  places: readonly { readonly id: string }[],
  of: (place: string) => A,
): Readonly<Record<string, A>> =>
  Object.fromEntries(places.map(({ id }) => [id, of(id)]));

/** Those of the workspace in sight, or else how panels were left last. */
const gridsAtom = make((get) => get(currentDeskAtom) ?? get(settingsAtom));

const layoutsAtom = make((get) => {
  const grids = get(gridsAtom);
  const panels = get(allPanelsAtom);
  return byPlace(get(placesAtom), (place) => gridOf(grids, panels, place));
});

/** Keeps how the panels are now, which is also how the next project starts. */
function keep(ctx: WriteContext<unknown>, place: string, grid: Part) {
  const desk = ctx.get(currentDeskAtom);
  ctx.set(desksAtom, { _tag: "arrange", place, grid });
  // One that was started for some other work is no way for all to start.
  if (desk?.start !== undefined) return;
  const { grids } = ctx.get(settingsAtom);
  const value = { ...grids, [place]: grid };
  ctx.set(settingActionAtom, { _tag: "set", id: "grids", value });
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
    const before = gridOf(ctx.get(gridsAtom), panels, place);
    const after =
      action._tag === "reset"
        ? previewPart
        : changeGrid(before, action, panels);
    keep(ctx, place, after);
    if (
      place === "edit" &&
      hasFrameTools(before, panels) &&
      !hasFrameTools(gridOf(ctx.get(gridsAtom), panels, place), panels)
    ) {
      ctx.set(frameToolAtom, null);
    }
  },
);

/** A way for the tiles of a new workspace to start. */
export interface Start extends Pick<ReadyLayout, "startsIn"> {
  /** What a workspace keeps of it. */
  readonly id: string;
  /** What Fade calls it, or the name that someone gave it. */
  readonly title: MessageKey | { readonly name: string };
  readonly grid: Part;
}

const ownStart = {
  ...{ id: "own", title: "layout.own", startsIn: "any", grid: previewPart },
} as const satisfies Start;

const Saved = "saved:";
const savedStart = ({ name, grid }: SavedLayout): Start => ({
  ...{ id: `${Saved}${name}`, title: { name }, startsIn: "any" },
  grid: fromStored(grid),
});

/** Those that Fade comes with, and those saved before there were workspaces. */
export const startsAtom = make(
  (get): Readonly<Record<string, readonly Start[]>> => {
    const { savedLayouts } = get(settingsAtom);
    const panels = get(allPanelsAtom);
    return byPlace(get(placesAtom), (place) => {
      const here = inPlace(panels, place);
      const ready = readyLayouts.filter((one) => one.place === place);
      const saved = (savedLayouts?.[place] ?? []).map(savedStart);
      return [ownStart, ...ready, ...saved].map((one) => ({
        ...one,
        grid: whole(one.grid, here),
      }));
    });
  },
);

/** What one is called by its id, also when it is no longer there to start. */
export const titleOfStart = (id: string): Start["title"] | undefined =>
  id.startsWith(Saved)
    ? { name: id.slice(Saved.length) }
    : readyLayouts.find((one) => one.id === id)?.title;
