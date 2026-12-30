import type { Target } from "../../lib/workspace/grid-boxes";
import type { GripOf } from "./usePointerDrag";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { targetAt, targetAtTab } from "../../lib/workspace/grid-boxes";
import { heldPanelsAtom, placedAtom } from "../../lib/workspace/panel-atoms";
import { usePanels } from "./usePanels";
import { anywhere, usePointerDrag } from "./usePointerDrag";

const gripLook =
  "flex min-w-0 cursor-grab items-center gap-2 select-none active:cursor-grabbing";
/** The look of what can be dragged. */
export const gripClass = `${gripLook} touch-none`;
/** The same in a row that scrolls: a finger along it scrolls, and off it drags. */
export const scrolledGripClass = `${gripLook} touch-pan-x`;

/** Marks a tab with the panel that it is of. */
export const TabAttribute = "data-panel-tab";

/** Its panel starts anew when it comes to the front, and the tab with it. */
export const focusTab = (id: string) =>
  requestAnimationFrame(() =>
    document
      .querySelector<HTMLElement>(`[${TabAttribute}="${CSS.escape(id)}"]`)
      ?.focus(),
  );

/** The tab under a pointer, in a box from the corner of the area. */
function tabUnder(x: number, y: number, area: DOMRect) {
  const tab = document.elementFromPoint(x, y)?.closest(`[${TabAttribute}]`);
  const panel = tab?.getAttribute(TabAttribute);
  if (!tab || !panel) return null;
  const { left, top, width, height } = tab.getBoundingClientRect();
  const box = { left: left - area.left, top: top - area.top, width, height };
  return { panel, box };
}

/**
 * What moves panels when it is dragged: one, or all that share a space. A
 * button can still be clicked.
 */
export function usePanelDrag(
  ids: readonly string[],
  gripOf: GripOf = anywhere,
) {
  const { place, panel, change } = usePanels();
  const placed = useAtomValue(placedAtom);
  const [held, hold] = useAtom(heldPanelsAtom);
  const isHeld = held !== null && String(held.ids) === String(ids);
  const [only, ...others] = ids;
  const host = others.length === 0 ? panel(only ?? "")?.within : undefined;

  const letGo = ({ spot }: Target) => {
    if (spot._tag !== "within") change({ _tag: "move", place, ids, spot });
    else if (only !== undefined) change({ _tag: "putBack", place, id: only });
  };
  const handlers = usePointerDrag({
    gripOf,
    isHeld,
    onMove: ({ x, y, area }) => {
      if (!placed) return;
      const { left, top, width, height } = area;
      const within = { left: 0, top: 0, width, height };
      const point = { x: x - left, y: y - top };
      const target = targetAt(point, within, placed, host);
      const tab = target?.spot._tag === "with" ? tabUnder(x, y, area) : null;
      hold({ ids, to: tab ? targetAtTab(point, tab.panel, tab.box) : target });
    },
    onDrop: () => held?.to && letGo(held.to),
    onEnd: () => hold(null),
  });

  return { isHeld, handlers };
}
