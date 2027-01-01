import { useHotkey } from "@tanstack/react-hotkeys";
import { shortcuts } from "../../lib/shortcuts/shortcuts";
import { useUndo } from "./useUndo";

/** Undo and redo by keyboard. A text that is typed in has its own. */
export function useUndoKeys() {
  const undo = useUndo("back");
  const redo = useUndo("forth");
  useHotkey(shortcuts.undo, undo.run, {
    enabled: !undo.isDisabled,
    ignoreInputs: true,
  });
  useHotkey(shortcuts.redo, redo.run, {
    enabled: !redo.isDisabled,
    ignoreInputs: true,
  });
}
