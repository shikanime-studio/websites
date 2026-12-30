import { useAtom } from "@effect/atom-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { isMaskShownAtom } from "../../lib/edits/edits-atoms";
import { shortcuts } from "../../lib/shortcuts/shortcuts";

/** A key shows what the chosen step covers, and hides it again. */
export function useMaskKey() {
  const [isShown, setIsShown] = useAtom(isMaskShownAtom);
  useHotkey(shortcuts.toggleMask, () => setIsShown(!isShown), {
    requireReset: true,
  });
}
