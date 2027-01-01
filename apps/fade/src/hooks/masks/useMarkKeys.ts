import { useAtom } from "@effect/atom-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import {
  areMarksShownAtom,
  isMaskShownAtom,
} from "../../lib/edits/edits-atoms";
import { shortcuts } from "../../lib/shortcuts/shortcuts";

/**
 * One key shows what the chosen step covers and hides it again, and another
 * does so with all that is drawn over the photo.
 */
export function useMarkKeys() {
  const [isMaskShown, setIsMaskShown] = useAtom(isMaskShownAtom);
  const [areShown, setAreShown] = useAtom(areMarksShownAtom);
  useHotkey(shortcuts.toggleMask, () => setIsMaskShown(!isMaskShown), {
    requireReset: true,
  });
  useHotkey(shortcuts.toggleMarks, () => setAreShown(!areShown), {
    requireReset: true,
  });
}
