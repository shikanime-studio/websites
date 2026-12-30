import type { ModuleSettings } from "@shikanime-studio/images";
import { useAtomSet } from "@effect/atom-react";
import { pointedPresetAtom } from "../../lib/edits/edits-atoms";
import { useRest } from "../useRest";

/** Shows a preset on the photo while a mouse rests on it. */
export function usePointing(pointed: { modules: ModuleSettings } | "none") {
  const point = useAtomSet(pointedPresetAtom);
  return useRest(
    () => point(pointed),
    () => point(null),
  );
}
