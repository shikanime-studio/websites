import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import {
  canPasteAtom,
  copiedEditsAtom,
  pasteAtom,
} from "../../lib/edits/copied-atoms";
import { hasNoTextChosen } from "../../lib/shortcuts/among-photos";
import { shortcuts } from "../../lib/shortcuts/shortcuts";

/** Copies and pastes edits by keyboard, whatever is on screen. */
export function useCopyKeys() {
  const copy = useAtomSet(copiedEditsAtom);
  const paste = useAtomSet(pasteAtom);

  useHotkey(shortcuts.copyEdits, () => copy(), {
    // Some keymaps have the keys that also copy and paste text.
    enabled: hasNoTextChosen,
    ignoreInputs: true,
    requireReset: true,
  });
  useHotkey(shortcuts.pasteEdits, () => paste(), {
    enabled: useAtomValue(canPasteAtom),
    ignoreInputs: true,
    requireReset: true,
  });
}
