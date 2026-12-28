import type { MouseEvent, PointerEvent } from "react";
import type { Point } from "../../lib/workspace/grid-boxes";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useRef } from "react";
import { targetAt } from "../../lib/workspace/grid-boxes";
import { heldPanelAtom, placedAtom } from "../../lib/workspace/panel-atoms";
import { useKeydown } from "../useKeydown";
import { usePanels } from "./usePanels";

/** The look of what can be dragged. */
export const gripClass =
  "flex min-w-0 cursor-grab touch-none items-center gap-2 select-none active:cursor-grabbing";

/** Less than this is a click with an unsteady hand. */
const DragDistance = 6;

/** Marks what a held panel is put among, to find where that is. */
export const AreaAttribute = "data-panel-area";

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

/** What moves a panel when it is dragged. A button can still be clicked. */
export function usePanelDrag(id: string, gripOf: GripOf = anywhere) {
  const { place, change } = usePanels();
  const placed = useAtomValue(placedAtom);
  const [held, hold] = useAtom(heldPanelAtom);
  const isHeld = held?.id === id;
  const startRef = useRef<Point | null>(null);
  const wasDraggedRef = useRef(false);

  useKeydown(({ key }) => {
    if (!isHeld || key !== "Escape") return;
    startRef.current = null;
    hold(null);
  });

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
    hold({ id, to: targetAt(point, within, placed) });
  };
  const end = (event: PointerEvent<HTMLElement>) => {
    startRef.current = null;
    if (!isHeld) return;
    if (event.type === "pointerup" && held.to) {
      change({ _tag: "move", place, id, spot: held.to.spot });
    }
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
