import type { Place } from "./workspaces";

/**
 * Where the panels around the photo are, as data. Each is in one dock, and the
 * panels of a dock are stacked from top to bottom.
 */

export const Panels = ["versions", "steps", "scopes", "photos", "tools"] as const;
export type Panel = (typeof Panels)[number];

export const Docks = ["left", "right", "bottom"] as const;
export type Dock = (typeof Docks)[number];

export type Arrangement = Readonly<Record<Dock, readonly Panel[]>>;

export const PanelLabels: Readonly<Record<Panel, string>> = {
  versions: "Versions",
  steps: "Steps",
  scopes: "Scopes",
  photos: "Photos",
  tools: "Tools",
};

export const DockLabels: Readonly<Record<Dock, string>> = {
  left: "left",
  right: "right",
  bottom: "bottom",
};

export const initialArrangement: Arrangement = {
  left: ["versions"],
  right: ["scopes", "tools"],
  bottom: ["steps", "photos"],
};

/** In the Library the photos have the middle, and there is nothing to edit. */
export const isPanelOf = (place: Place, panel: Panel): boolean =>
  place === "edit" || panel === "tools";

/** Lists of settings need height. A strip under the photo has none. */
export const canBeIn = (panel: Panel, dock: Dock): boolean =>
  dock !== "bottom" || panel === "steps" || panel === "photos";

export const dockOf = (arrangement: Arrangement, panel: Panel): Dock =>
  Docks.find((dock) => arrangement[dock].includes(panel))!;

/** Every panel exactly once, whatever another version of Fade has stored. */
export function arrange(stored: Partial<Arrangement> = {}): Arrangement {
  const placed = new Set<Panel>();
  const keep = (dock: Dock) =>
    (stored[dock] ?? []).filter((panel) => {
      const isKept = canBeIn(panel, dock) && !placed.has(panel);
      if (isKept) placed.add(panel);
      return isKept;
    });
  const kept = { left: keep("left"), right: keep("right"), bottom: keep("bottom") };
  const withMissing = (dock: Dock) => [
    ...kept[dock],
    ...initialArrangement[dock].filter((panel) => !placed.has(panel)),
  ];
  return {
    left: withMissing("left"),
    right: withMissing("right"),
    bottom: withMissing("bottom"),
  };
}

/** Put a panel in a dock, above another one there or at the end. */
export function movePanel(
  arrangement: Arrangement,
  panel: Panel,
  dock: Dock,
  before?: Panel,
): Arrangement {
  if (!canBeIn(panel, dock) || before === panel) return arrangement;
  const without = (from: Dock) =>
    arrangement[from].filter((other) => other !== panel);
  const others = without(dock);
  const at = before === undefined ? -1 : others.indexOf(before);
  const index = at < 0 ? others.length : at;
  return {
    left: without("left"),
    right: without("right"),
    bottom: without("bottom"),
    [dock]: [...others.slice(0, index), panel, ...others.slice(index)],
  };
}

const FillOrder: readonly Panel[] = [
  "tools",
  "versions",
  "photos",
  "steps",
  "scopes",
];

/** The panel at a side that takes the height the others leave. */
export const fillOf = (shown: readonly Panel[]): Panel | undefined =>
  FillOrder.find((panel) => shown.includes(panel));

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Which dock a panel held at this point goes to, or none over the photo. */
export function dockAt(
  panel: Panel,
  point: { readonly x: number; readonly y: number },
  area: Box,
): Dock | null {
  const x = (point.x - area.left) / area.width;
  const y = (point.y - area.top) / area.height;
  if (x < 0.25) return "left";
  if (x > 0.75) return "right";
  return y > 0.6 && canBeIn(panel, "bottom") ? "bottom" : null;
}

/** The first of these panels that a point is above the middle of. */
export const panelBelow = (
  y: number,
  boxes: ReadonlyArray<Pick<Box, "top" | "height"> & { readonly panel: Panel }>,
): Panel | undefined =>
  boxes.find(({ top, height }) => y < top + height / 2)?.panel;
