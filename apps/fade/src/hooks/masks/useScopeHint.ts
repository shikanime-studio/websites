import type { PointerEvent } from "react";
import { useAtomSet } from "@effect/atom-react";
import { Duration } from "effect";
import { useEffect, useRef } from "react";
import { PAGE_POLICY } from "../../lib/config";
import { glancedStepAtom, pointedStepAtom } from "../../lib/edits/edits-atoms";

/** Shows on the photo where a step works while a mouse rests on something. */
function usePointed(id: string) {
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
  const enter = ({ pointerType }: Pick<PointerEvent, "pointerType">) => {
    if (pointerType !== "mouse") return;
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(
      point,
      Duration.toMillis(PAGE_POLICY.rest.step),
      id,
    );
  };
  return { enter, leave, show: () => point(id) };
}

/**
 * Handlers for what stands for a step: while a mouse rests on it, the photo
 * shows where that step works. A finger can't rest, and sees it for a moment.
 */
export function useScopeHint(id: string) {
  const { enter, leave } = usePointed(id);
  const glance = useAtomSet(glancedStepAtom);
  const isMouseRef = useRef(true);
  return {
    onPointerEnter: enter,
    onPointerLeave: leave,
    // It is chosen or moved, and what it does is of interest again.
    onPointerDown: ({ pointerType }: Pick<PointerEvent, "pointerType">) => {
      isMouseRef.current = pointerType === "mouse";
      leave();
    },
    onClickCapture: () => {
      if (!isMouseRef.current) glance(id);
      isMouseRef.current = true;
    },
  };
}

/**
 * Handlers for the shape of a step on the photo: what it covers shows while a
 * mouse is on it, and while a finger pulls at it.
 */
export function useShapeHint(id: string) {
  const { enter, leave, show } = usePointed(id);
  const lift = ({ pointerType }: Pick<PointerEvent, "pointerType">) => {
    if (pointerType !== "mouse") leave();
  };
  return {
    onPointerEnter: enter,
    onPointerLeave: leave,
    // The parts of the shape keep the pointer to themselves.
    onPointerDownCapture: show,
    onPointerUpCapture: lift,
    onPointerCancelCapture: lift,
  };
}
