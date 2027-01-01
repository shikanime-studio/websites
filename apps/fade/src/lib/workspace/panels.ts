import type { PanelSpot } from "@shikanime-studio/design/tiles/panels";

/** The filter of all photos, which is a menu until it is made a panel. */
export const FilterId = "filter";

/** The panel of what changes a photo, whose tabs are the groups of tools. */
export const ToolsId = "tools";

/** The panel that those share a space with that wait folded at the right. */
export const AsideId = "export";
/** Where they stand: under the tools. */
export const AsideOrder = 200;

/** In pixels. The same in every place, so that the photo stays where it is. */
export const SideWidth = { left: 280, right: 300 } as const;

/** What a panel of Fade says about where it goes, before anyone moves it. */
export interface PlacedPanel extends PanelSpot {
  /** The ids of the places that it is in. Without them, all. */
  readonly places?: readonly string[];
  /** The one tool that it is for. It is explained by that. */
  readonly only?: string | undefined;
}

export const isIn = ({ places }: PlacedPanel, place: string): boolean =>
  places?.includes(place) ?? true;
