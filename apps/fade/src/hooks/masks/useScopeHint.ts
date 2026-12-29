import { useAtomSet } from "@effect/atom-react";
import { useEffect, useRef } from "react";
import { pointedStepAtom } from "../../lib/edits/edits-atoms";

/** A pointer that only passes by, in milliseconds, asks for nothing. */
const Rest = 200;

/**
 * Handlers for what stands for a step: while a mouse rests on it, the photo
 * shows where that step works. A finger can't rest, and has the switch.
 */
export function useScopeHint(id: string) {
  const point = useAtomSet(pointedStepAtom);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const leave = () => {
    clearTimeout(timerRef.current);
    point((pointed) => (pointed === id ? null : pointed));
  };
  const leaveRef = useRef(leave);
  useEffect(() => {
    leaveRef.current = leave;
  });
  // What is taken away under the pointer is never left.
  useEffect(() => () => leaveRef.current(), []);
  return {
    onPointerEnter: ({ pointerType }: { pointerType: string }) => {
      if (pointerType !== "mouse") return;
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(point, Rest, id);
    },
    onPointerLeave: leave,
    // It is chosen or moved, and what it does is of interest again.
    onPointerDown: leave,
  };
}
