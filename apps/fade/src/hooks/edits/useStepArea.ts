import type { PlaceKind } from "../../lib/edits/edits";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { editActionAtom, pickModeAtom } from "../../lib/edits/edits-atoms";
import { chosenAreaAtom } from "../../lib/edits/step-atoms";

/** Which part of the photo the chosen step is for, and how to change that. */
export function useStepArea() {
  const chosen = useAtomValue(chosenAreaAtom);
  const dispatch = useAtomSet(editActionAtom);
  const pick = useAtomSet(pickModeAtom);
  const setArea = (area: PlaceKind) => {
    if (!chosen) return;
    dispatch({ _tag: "placeLayer", id: chosen.id, area });
    // Which colors, is the next thing to say.
    pick(area === "range" ? "replace" : null);
  };
  return { area: chosen?.area ?? null, setArea };
}
