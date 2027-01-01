import type { ReactElement, ReactNode } from "react";
import type { Space } from "./grid";
import type { Placed, Target } from "./grid-boxes";
import type { GridChange } from "./grid-changes";
import type { PanelSpot } from "./panels";
import { createContext, use } from "react";

/** One of the panels in the tiles: where it goes, and what its tab says. */
export interface TilePanel extends PanelSpot {
  /** What the tab says, in the language of the person. */
  readonly name: string;
  readonly icon: ReactElement;
  /**
   * Tabs of its own, in place of the one with its name, so that no tile has
   * tabs under tabs. They are told whether the panel is in front.
   */
  readonly tabs?: (isFront: boolean) => ReactNode;
  /** What is wrong in it, which puts a warning sign on its title. */
  readonly trouble?: TileTrouble | undefined;
}

/** Something wrong in a panel, for its title and for what is under it. */
export interface TileTrouble {
  /** All of it in words, for the bubble of the title. */
  readonly said: string;
  /** What is told in the panel, under what it shows. */
  readonly notice?: ReactNode;
}

/** What a panel is told about the tile that it is in. */
export interface TileRoom {
  /** Whether it has more room across than down. */
  readonly isWide: boolean;
}

export interface TilesValue {
  readonly placed: Placed;
  readonly panel: (id: string) => TilePanel | undefined;
  readonly change: (change: GridChange) => void;
  readonly renderPanel: (id: string, room: TileRoom) => ReactNode;
  readonly renderAside: ((id: string) => ReactNode) | undefined;
}

/** The panels that are being dragged to another place. */
export interface HeldPanels {
  /** One, or all that share a tile. */
  readonly ids: readonly string[];
  /** Where they go when they are let go, or null to stay where they are. */
  readonly to: Target | null;
}

export interface HeldValue {
  readonly held: HeldPanels | null;
  readonly hold: (held: HeldPanels | null) => void;
}

export const TilesContext = createContext<TilesValue | null>(null);
/** Apart from the rest, as it changes with every move of a pointer. */
export const HeldContext = createContext<HeldValue | null>(null);

function within<Value>(value: Value | null): Value {
  if (value === null) throw new Error("This only works within StudioTiles");
  return value;
}

export const useTiles = (): TilesValue => within(use(TilesContext));
export const useHeld = (): HeldValue => within(use(HeldContext));

/** The panels of a space that there are. */
export function usePanelsOf(space: Space): readonly TilePanel[] {
  const { panel } = useTiles();
  return space.panels.flatMap((id) => panel(id) ?? []);
}
