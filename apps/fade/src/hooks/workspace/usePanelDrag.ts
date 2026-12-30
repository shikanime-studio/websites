import type { MouseEvent, PointerEvent } from "react";
import type { Point, Target } from "../../lib/workspace/grid-boxes";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useRef } from "react";
import { targetAt, targetAtTab } from "../../lib/workspace/grid-boxes";
import { heldPanelsAtom, placedAtom } from "../../lib/workspace/panel-atoms";
import { usePanels } from "./usePanels";

/** The look of what can be dragged. */
export const gripClass =
  "flex min-w-0 cursor-grab touch-none items-center gap-2 select-none active:cursor-grabbing";

/** Less than this is a click with an unsteady hand. */
const DragDistance = 6;

/** Marks what a held panel is put among, to find where that is. */
export const AreaAttribute = "data-panel-area";

/** Marks a tab with the panel that it is of. */
export const TabAttribute = "data-panel-tab";

/** What is dragged here, or null for what has a use of its own. */
type GripOf = (event: PointerEvent<HTMLElement>) => Element | null;

/** All of it, but for the buttons in it. */
const anywhere: GripOf = ({ target, currentTarget }) => {
  const button = target instanceof Element && target.closest("button");
  return !button || button === currentTarget ? currentTarget : null;
};

/** Only the button that folds it. A finger that starts there scrolls. */
export const byFold: GripOf = ({ target, currentTarget, pointerType }) => {
  const fold = currentTarget.querySelector("button[aria-expanded]");
  const isOn =
    target instanceof Element &&
    fold?.contains(target) === true &&
    pointerType !== "touch";
  return isOn ? fold : null;
};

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
  const startRef = useRef<Point | null>(null);
  const wasDraggedRef = useRef(false);

  const giveUp = () => {
    startRef.current = null;
    hold(null);
  };
  useHotkey("Escape", giveUp, { enabled: isHeld, conflictBehavior: "allow" });

  const start = (event: PointerEvent<HTMLElement>) => {
    wasDraggedRef.current = false;
    const grip = gripOf(event);
    if (event.button !== 0 || !grip) return;
    grip.setPointerCapture(event.pointerId);
    startRef.current = { x: event.clientX, y: event.clientY };
  };
  const drag = (event: PointerEvent<HTMLElement>) => {
    const { clientX: x, clientY: y } = event;
    const from = startRef.current;
    if (!from) return;
    const distance = Math.hypot(x - from.x, y - from.y);
    if (!isHeld && distance < DragDistance) return;
    wasDraggedRef.current = true;
    const area = event.currentTarget
      .closest(`[${AreaAttribute}]`)
      ?.getBoundingClientRect();
    if (!area || !placed) return;
    const { left, top, width, height } = area;
    const within = { left: 0, top: 0, width, height };
    const point = { x: x - left, y: y - top };
    const target = targetAt(point, within, placed, host);
    const tab = target?.spot._tag === "with" ? tabUnder(x, y, area) : null;
    hold({ ids, to: tab ? targetAtTab(point, tab.panel, tab.box) : target });
  };
  const letGo = ({ spot }: Target) => {
    if (spot._tag !== "within") change({ _tag: "move", place, ids, spot });
    else if (only !== undefined) change({ _tag: "putBack", place, id: only });
  };
  const end = (event: PointerEvent<HTMLElement>) => {
    startRef.current = null;
    if (!isHeld) return;
    if (event.type === "pointerup" && held.to) letGo(held.to);
    hold(null);
  };
  /** The browser takes the end of a drag for a click as well. */
  const click = (event: MouseEvent<HTMLElement>) => {
    if (wasDraggedRef.current) event.stopPropagation();
  };

  return {
    isHeld,
    handlers: {
      onPointerDown: start,
      onPointerMove: drag,
      onPointerUp: end,
      onPointerCancel: end,
      onClickCapture: click,
    },
  };
}
