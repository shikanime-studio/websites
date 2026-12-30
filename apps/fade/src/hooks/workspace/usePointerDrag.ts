import type { MouseEvent, PointerEvent } from "react";
import type { Point } from "../../lib/workspace/grid-boxes";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useRef } from "react";

/** Less than this is a click with an unsteady hand. */
const DragDistance = 6;

/** Marks what is dragged around in, to find where that is. */
export const AreaAttribute = "data-panel-area";

/** What is dragged here, or null for what has a use of its own. */
export type GripOf = (event: PointerEvent<HTMLElement>) => Element | null;

/** All of it, but for the buttons in it. */
export const anywhere: GripOf = ({ target, currentTarget }) => {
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

interface Moved extends Point {
  /** Where the area is that it is dragged in. */
  readonly area: DOMRect;
}

/** Drags with a pointer, which Escape gives up. A button can still be clicked. */
export function usePointerDrag({
  gripOf,
  isHeld,
  onMove,
  onDrop,
  onEnd,
}: {
  gripOf: GripOf;
  isHeld: boolean;
  onMove: (to: Moved) => void;
  /** Let go, before the end. */
  onDrop: () => void;
  onEnd: () => void;
}) {
  const startRef = useRef<Point | null>(null);
  const wasDraggedRef = useRef(false);

  const giveUp = () => {
    startRef.current = null;
    onEnd();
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
    if (area) onMove({ x, y, area });
  };
  const end = (event: PointerEvent<HTMLElement>) => {
    startRef.current = null;
    if (!isHeld) return;
    if (event.type === "pointerup") onDrop();
    onEnd();
  };
  /** The browser takes the end of a drag for a click as well. */
  const click = (event: MouseEvent<HTMLElement>) => {
    if (wasDraggedRef.current) event.stopPropagation();
  };

  return {
    onPointerDown: start,
    onPointerMove: drag,
    onPointerUp: end,
    onPointerCancel: end,
    onClickCapture: click,
  };
}
