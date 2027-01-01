import type { Way } from "../../lib/edits/trail";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  isChangingAllAtom,
  lastSharedChangeAtom,
  lastUndoneAtom,
  redoAllAtom,
  undoAllAtom,
} from "../../lib/edits/together-atoms";
import { canGoAtom, goAtom } from "../../lib/edits/trail-atoms";
import { chosenAtom } from "../../lib/ui-atoms";

const Shared = {
  back: { lastAtom: lastSharedChangeAtom, goAtom: undoAllAtom },
  forth: { lastAtom: lastUndoneAtom, goAtom: redoAllAtom },
} as const;

/**
 * Undo or redo: on the photo on screen, or on all photos that are chosen with
 * it, as those are edited as one.
 */
export function useUndo(way: Way) {
  const isShared = useAtomValue(chosenAtom).size > 1;
  const canGo = useAtomValue(canGoAtom(way));
  const go = useAtomSet(goAtom);
  const hasShared = useAtomValue(Shared[way].lastAtom) !== null;
  const isChanging = useAtomValue(isChangingAllAtom);
  const [{ waiting }, goAll] = useAtom(Shared[way].goAtom);
  return isShared
    ? {
        isDisabled: !hasShared || isChanging,
        isLoading: waiting,
        run: () => goAll(),
      }
    : { isDisabled: !canGo, isLoading: false, run: () => go(way) };
}
