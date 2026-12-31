import type { Box, Target } from "./grid-boxes";
import type { GripOf } from "./usePointerDrag";
import { targetAt, targetAtTab } from "./grid-boxes";
import { TabAttribute } from "./marks";
import { useHeld, useTiles } from "./tiles-context";
import { anywhere, usePointerDrag } from "./usePointerDrag";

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
 * What moves panels when it is dragged: one, or all that share a tile. A button
 * can still be clicked. For what stands in `StudioTiles`.
 */
export function usePanelDrag(
  ids: readonly string[],
  gripOf: GripOf = anywhere,
) {
  const { placed, panel, change } = useTiles();
  const { held, hold } = useHeld();
  const isHeld = held !== null && String(held.ids) === String(ids);
  const [only, ...others] = ids;
  const host = others.length === 0 ? panel(only ?? "")?.within : undefined;

  const letGo = ({ spot }: Target) => {
    if (spot._tag !== "within") change({ _tag: "move", ids, spot });
    else if (only !== undefined) change({ _tag: "putBack", id: only });
  };
  const handlers = usePointerDrag({
    gripOf,
    isHeld,
    onMove: ({ x, y, area }) => {
      const { left, top, width, height } = area;
      const within: Box = { left: 0, top: 0, width, height };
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
