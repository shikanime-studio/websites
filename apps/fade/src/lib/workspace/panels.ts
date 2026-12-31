import type { Side } from "./grid";

/**
 * What the panels are around. It is one of them, and moves like them, but it is
 * always there: it can't be folded, and takes the room that the others leave.
 */
export const PreviewId = "preview";

/** The filter of the Library, which is a menu until it is made a panel. */
export const FilterId = "filter";

/** In pixels. The same in every place, so that the photo stays where it is. */
export const SideWidth = { left: 280, right: 300 } as const;

/** What a panel says about where it goes, before anyone moves it. */
export interface PanelSpot {
  readonly id: string;
  /** The side of the photo that it starts at. */
  readonly side: Side;
  /** Lower ones start above higher ones, and come first in lists. */
  readonly order: number;
  /** Of those in a line, the highest takes the room that is left. */
  readonly stretch: number;
  /** In pixels, with its title, until it is resized. */
  readonly width: number;
  readonly height: number;
  /** The ids of the places that it is in. Without them, all. */
  readonly places?: readonly string[];
  /** The panel that it is a part of until it is moved out. */
  readonly within?: string;
  /** The one tool that it is for. It is explained by that. */
  readonly only?: string | undefined;
  /** The panel that it starts as a tab of, behind it. */
  readonly tabOf?: string;
  /** The panel of an earlier Fade that it was a part of. */
  readonly was?: string;
}

export const isIn = ({ places }: PanelSpot, place: string): boolean =>
  places?.includes(place) ?? true;

export const comparePanels = (a: PanelSpot, b: PanelSpot): number =>
  a.order - b.order || (a.id < b.id ? -1 : Number(a.id > b.id));

/** Whether a panel is shown in another one, unless it is moved to the grid. */
export const startsWithin = (
  panel: PanelSpot,
  panels: readonly PanelSpot[],
): boolean =>
  panels.some(({ id, within }) => id === panel.within && within === undefined);

/** Whether a panel starts in the space of another one. */
export const startsAsTab = (
  panel: PanelSpot,
  panels: readonly PanelSpot[],
): boolean =>
  panels.some(
    ({ id, within, tabOf }) =>
      id === panel.tabOf && within === undefined && tabOf === undefined,
  );

/** What a stored panel is by now: itself, or those that it was split into. */
export function heirsOf(
  id: string,
  panels: readonly PanelSpot[],
): readonly string[] {
  if (panels.some((panel) => panel.id === id)) return [id];
  const heirs = panels.filter(({ was }) => was === id).sort(comparePanels);
  return heirs.length > 0 ? heirs.map((heir) => heir.id) : [id];
}
