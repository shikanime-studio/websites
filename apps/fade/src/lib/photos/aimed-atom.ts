import type { FileItem } from "./fs";
import { make } from "effect/reactivity/Atom";
import { chosenFilesAtom } from "./chosen-atoms";
import { selectedItemAtom } from "./gallery-atoms";

/** The photos that a change goes to: those chosen, or the one on screen. */
export const aimedFilesAtom = make((get): readonly FileItem[] => {
  const chosen = get(chosenFilesAtom);
  const shown = get(selectedItemAtom);
  return chosen.length > 0 ? chosen : shown ? [shown] : [];
});
