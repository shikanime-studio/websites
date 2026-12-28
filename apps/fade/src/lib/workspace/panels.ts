import type { Side } from "./grid";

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
  /** The ids of the places that it is in. */
  readonly places: readonly string[];
  /** The panel that it is a part of until it is moved out. */
  readonly within?: string;
}

export const comparePanels = (a: PanelSpot, b: PanelSpot): number =>
  a.order - b.order || (a.id < b.id ? -1 : Number(a.id > b.id));

/** Whether a panel is shown in another one, unless it is moved to the grid. */
export const startsWithin = (
  panel: PanelSpot,
  panels: readonly PanelSpot[],
): boolean =>
  panels.some(({ id, within }) => id === panel.within && within === undefined);
