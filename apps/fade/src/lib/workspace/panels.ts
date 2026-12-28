import type { Place } from "./workspaces";

/**
 * Where the panels around the photo are, as data. Each is in one dock, and the
 * panels of a dock are stacked from top to bottom. Which panels there are is an
 * open list, so nothing here knows any of them by name.
 */

export const Docks = ["left", "right", "bottom"] as const;
export type Dock = (typeof Docks)[number];

/** What a panel says about where it goes. */
export interface PanelSpot {
  readonly id: string;
  /** Where it can be, first where it is until it is moved. */
  readonly docks: readonly [Dock, ...Dock[]];
  /** Lower ones start above higher ones, and come first in lists. */
  readonly order: number;
  /** At a side, the highest of those shown takes the height that is left. */
  readonly stretch: number;
  readonly places: readonly Place[];
}

/** Ids of panels. Some may be of panels that are not there now. */
export type Arrangement = Readonly<Record<Dock, readonly string[]>>;

/** As the arrangement of an earlier Fade, or of one with other panels. */
export type StoredArrangement = Partial<Arrangement>;

export const comparePanels = (a: PanelSpot, b: PanelSpot): number =>
  a.order - b.order || (a.id < b.id ? -1 : Number(a.id > b.id));

export const canBeIn = (panel: PanelSpot, dock: Dock): boolean =>
  panel.docks.includes(dock);

export const dockOf = (
  arrangement: Arrangement,
  id: string,
): Dock | undefined => Docks.find((dock) => arrangement[dock].includes(id));

/** Put a panel above the first that starts lower, and move no other. */
function withUsual(
  ids: readonly string[],
  panel: PanelSpot,
  known: ReadonlyMap<string, PanelSpot>,
): readonly string[] {
  const below = ids.findIndex((id) => {
    const other = known.get(id);
    return other !== undefined && comparePanels(panel, other) < 0;
  });
  const at = below < 0 ? ids.length : below;
  return [...ids.slice(0, at), panel.id, ...ids.slice(at)];
}

/**
 * Every panel exactly once, where it can be, whatever is stored. One that is
 * stored but not there keeps its spot, to be back in it when it returns.
 */
export function arrange(
  panels: readonly PanelSpot[],
  stored: StoredArrangement = {},
): Arrangement {
  const known = new Map(panels.map((panel) => [panel.id, panel]));
  const placed = new Set<string>();
  const keep = (dock: Dock) =>
    (stored[dock] ?? []).filter((id) => {
      const panel = known.get(id);
      const isKept = !placed.has(id) && (!panel || canBeIn(panel, dock));
      if (isKept) placed.add(id);
      return isKept;
    });
  const kept = {
    left: keep("left"),
    right: keep("right"),
    bottom: keep("bottom"),
  };
  return panels
    .filter(({ id }) => !placed.has(id))
    .sort(comparePanels)
    .reduce<Arrangement>((all, panel) => {
      const [dock] = panel.docks;
      return { ...all, [dock]: withUsual(all[dock], panel, known) };
    }, kept);
}

/** Put a panel in a dock, above another one there or at the end. */
export function movePanel(
  arrangement: Arrangement,
  panel: PanelSpot,
  dock: Dock,
  before?: string,
): Arrangement {
  if (!canBeIn(panel, dock) || before === panel.id) return arrangement;
  const without = (from: Dock) =>
    arrangement[from].filter((other) => other !== panel.id);
  const others = without(dock);
  const at = before === undefined ? -1 : others.indexOf(before);
  const index = at < 0 ? others.length : at;
  return {
    left: without("left"),
    right: without("right"),
    bottom: without("bottom"),
    [dock]: [...others.slice(0, index), panel.id, ...others.slice(index)],
  };
}

/** The panel at a side that takes the height the others leave. */
export const fillOf = <P extends PanelSpot>(
  shown: readonly P[],
): P | undefined =>
  [...shown].sort((a, b) => b.stretch - a.stretch || comparePanels(a, b))[0];

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Which dock a panel held at this point goes to, or none over the photo. */
export function dockAt(
  panel: PanelSpot,
  point: { readonly x: number; readonly y: number },
  area: Box,
): Dock | null {
  const x = (point.x - area.left) / area.width;
  const y = (point.y - area.top) / area.height;
  const dock =
    x < 0.25 ? "left" : x > 0.75 ? "right" : y > 0.6 ? "bottom" : null;
  return dock && canBeIn(panel, dock) ? dock : null;
}

/** The first of these panels that a point is above the middle of. */
export const panelBelow = (
  y: number,
  boxes: ReadonlyArray<Pick<Box, "top" | "height"> & { readonly id: string }>,
): string | undefined =>
  boxes.find(({ top, height }) => y < top + height / 2)?.id;
