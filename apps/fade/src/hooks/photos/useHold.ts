import type { MouseEvent, PointerEvent } from "react";
import { Duration } from "effect";
import { useEffect, useRef } from "react";
import { PAGE_POLICY } from "../../lib/config";

/** In pixels. Further, and the finger scrolls. */
const Slack = 10;

/** Handlers for an element that does something else when a finger stays on it. */
export function useHold(onHold: () => void) {
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const startRef = useRef({ x: 0, y: 0 });
  const isHeldRef = useRef(false);
  const cancel = () => clearTimeout(timerRef.current);
  useEffect(() => () => clearTimeout(timerRef.current), []);

  return {
    onPointerDown: ({ pointerType, clientX: x, clientY: y }: PointerEvent) => {
      isHeldRef.current = false;
      if (pointerType === "mouse") return;
      startRef.current = { x, y };
      cancel();
      timerRef.current = setTimeout(() => {
        isHeldRef.current = true;
        onHold();
      }, Duration.toMillis(PAGE_POLICY.rest.finger));
    },
    onPointerMove: ({ clientX, clientY }: PointerEvent) => {
      const { x, y } = startRef.current;
      if (Math.hypot(clientX - x, clientY - y) > Slack) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    // The menu of the browser comes up at about the same time.
    onContextMenu: (event: MouseEvent) => {
      const { nativeEvent } = event;
      // Not every browser says what opened it.
      const isMouse =
        "pointerType" in nativeEvent && nativeEvent.pointerType === "mouse";
      if (!isMouse) event.preventDefault();
    },
    // The finger that lifts is no tap as well.
    onClickCapture: (event: MouseEvent) => {
      if (!isHeldRef.current) return;
      isHeldRef.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
