import type { PointerEvent } from "react";
import { useEffect, useEffectEvent, useRef } from "react";

/** So that nothing happens for all that a mouse only passes. */
const Rest = 150;

/** Tells when a mouse rests on something, and when it leaves or that is gone. */
export function useRest(onRest: () => void, onLeave: () => void) {
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const leave = () => {
    clearTimeout(timerRef.current);
    timerRef.current = undefined;
    onLeave();
  };
  const leaveLast = useEffectEvent(leave);
  useEffect(() => () => leaveLast(), []);
  return {
    leave,
    handlers: {
      // A list that scrolls under a mouse that rests is not pointed at.
      onPointerMove: ({ pointerType, buttons }: PointerEvent) => {
        // Something is dragged over it, or from it.
        if (buttons !== 0) leave();
        else if (pointerType === "mouse" && !timerRef.current) {
          timerRef.current = setTimeout(onRest, Rest);
        }
      },
      onPointerLeave: leave,
    },
  };
}
