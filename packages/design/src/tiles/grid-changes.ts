import type { Axis, Part, Spot } from "./grid";
import type { PanelSpot } from "./panels";
import { fold, put, resize, reveal, spaceOf, take } from "./grid";

/** What people do to a grid, as data that an app can keep, send or undo. */
export type GridChange =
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
  /** Back into the panel that it started within. */
  | { readonly _tag: "putBack"; readonly id: string };

/** The panel that a panel is seen in: itself, unless it is within another. */
export const holderOf = (
  grid: Part,
  { id, within }: { readonly id: string; readonly within?: string },
): string => (within !== undefined && !spaceOf(grid, id) ? within : id);

/** The grid after a change. One that names no panel there is changes nothing. */
export function changeGrid(
  grid: Part,
  change: GridChange,
  panels: readonly PanelSpot[],
): Part {
  switch (change._tag) {
    case "fold":
      return fold(grid, change.ids, change.isFolded);
    case "reveal": {
      const sought = panels.find(({ id }) => id === change.id);
      return sought ? reveal(grid, holderOf(grid, sought)) : grid;
    }
    case "move":
      return put(grid, change.ids, change.spot);
    case "resize":
      return resize(grid, change, (id) => change.seen.includes(id));
    case "putBack": {
      const host = panels.find(({ id }) => id === change.id)?.within;
      const without = take(grid, [change.id]);
      return host === undefined ? without : reveal(without, host);
    }
  }
}
