import type { PointedPreset } from "../../lib/edits/edits-atoms";
import { useAtomSet } from "@effect/atom-react";
import { pointedPresetAtom } from "../../lib/edits/edits-atoms";
import { useRest } from "../useRest";

/** Shows a preset on the photo and its sliders while something rests on it. */
export function usePointing(pointed: PointedPreset) {
  const point = useAtomSet(pointedPresetAtom);
  const { settle, handlers, focusHandlers } = useRest(
    () => point(pointed),
    () => point(null),
  );
  return {
    /** From now on it is the one that the photo has, whatever that is. */
    given: () => settle(() => point("given")),
    handlers: { ...handlers, ...focusHandlers },
  };
}
