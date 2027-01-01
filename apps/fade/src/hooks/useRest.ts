import type { FocusEvent, PointerEvent } from "react";
import { Duration } from "effect";
import { useEffect, useEffectEvent, useRef } from "react";
import { PAGE_POLICY } from "../lib/config";

/**
 * Tells when a mouse rests on something, or the keyboard with its focus, and
 * when it leaves or that is gone.
 */
export function useRest(onRest: () => void, onLeave: () => void) {
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const leave = () => {
    clearTimeout(timerRef.current);
    timerRef.current = undefined;
    onLeave();
  };
  const start = () => {
    timerRef.current ??= setTimeout(
      onRest,
      Duration.toMillis(PAGE_POLICY.rest.pointer),
    );
  };
  const leaveLast = useEffectEvent(leave);
  useEffect(() => () => leaveLast(), []);
  return {
    /** Does this in place of what waits, if anything rests on it. */
    settle: (onSettle: () => void) => {
      if (timerRef.current === undefined) return;
      clearTimeout(timerRef.current);
      onSettle();
    },
    handlers: {
      // A list that scrolls under a mouse that rests is not pointed at.
      onPointerMove: ({ pointerType, buttons }: PointerEvent) => {
        // Something is dragged over it, or from it.
        if (buttons !== 0) leave();
        else if (pointerType === "mouse") start();
      },
      onPointerLeave: leave,
    },
    focusHandlers: {
      // A press gives the focus too, and is not one to look first.
      onFocus: ({ currentTarget }: FocusEvent) => {
        if (currentTarget.matches(":focus-visible")) start();
      },
      onBlur: leave,
    },
  };
}
