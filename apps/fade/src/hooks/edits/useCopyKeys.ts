import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import {
  canPasteAtom,
  copiedEditsAtom,
  pasteAtom,
} from "../../lib/edits/copied-atoms";
import { shortcuts } from "../../lib/shortcuts/shortcuts";

/** Copies and pastes edits by keyboard, whatever is on screen. */
export function useCopyKeys() {
  const copy = useAtomSet(copiedEditsAtom);
  const paste = useAtomSet(pasteAtom);

  useHotkey(shortcuts.copyEdits, () => copy(), { requireReset: true });
  useHotkey(shortcuts.pasteEdits, () => paste(), {
    enabled: useAtomValue(canPasteAtom),
    requireReset: true,
    // Also when there is nothing to paste: the browser would paste text.
    preventDefault: "always",
  });
}
