import { useAtomSet, useAtomValue } from "@effect/atom-react";
import {
  canPasteAtom,
  copiedEditsAtom,
  pasteAtom,
} from "../../lib/edits/copied-atoms";
import { useKeydown } from "../useKeydown";

/** Copies and pastes edits by keyboard, whatever is on screen. */
export function useCopyKeys() {
  const copy = useAtomSet(copiedEditsAtom);
  const paste = useAtomSet(pasteAtom);
  const canPaste = useAtomValue(canPasteAtom);

  useKeydown((event) => {
    const isCommand = (event.ctrlKey || event.metaKey) && event.shiftKey;
    const key = event.key.toLowerCase();
    if (!isCommand || event.defaultPrevented || event.repeat) return;
    if (key !== "c" && key !== "v") return;
    event.preventDefault();
    if (key === "c") copy();
    else if (canPaste) paste();
  });
}
