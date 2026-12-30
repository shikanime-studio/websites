import type { ModuleSettings } from "@shikanime-studio/images";
import type { PointerEvent } from "react";
import { useAtomSet } from "@effect/atom-react";
import { useEffect, useRef } from "react";
import { pointedPresetAtom } from "../../lib/edits/edits-atoms";

/** So that the photo does not change for each one that the mouse passes. */
const Rest = 150;

/** Shows a preset on the photo while a mouse rests on it. */
export function usePointing(pointed: { modules: ModuleSettings } | "none") {
  const point = useAtomSet(pointedPresetAtom);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const leave = () => {
    clearTimeout(timerRef.current);
    timerRef.current = undefined;
    point(null);
  };
  useEffect(
    () => () => {
      clearTimeout(timerRef.current);
      point(null);
    },
    [point],
  );
  return {
    leave,
    handlers: {
      // A list that scrolls under a mouse that rests is not pointed at.
      onPointerMove: ({ pointerType }: PointerEvent) => {
        if (pointerType !== "mouse" || timerRef.current) return;
        timerRef.current = setTimeout(point, Rest, pointed);
      },
      onPointerLeave: leave,
    },
  };
}
