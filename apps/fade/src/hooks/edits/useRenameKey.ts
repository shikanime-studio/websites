import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { isLoadingEditsAtom } from "../../lib/edits/edits-atoms";
import { chosenStepAtom, renamedStepAtom } from "../../lib/edits/step-atoms";
import { shortcuts } from "../../lib/shortcuts/shortcuts";

/** A key gives the chosen step another name. A branch has none. */
export function useRenameKey() {
  const { id, name } = useAtomValue(chosenStepAtom);
  const isLoading = useAtomValue(isLoadingEditsAtom);
  const rename = useAtomSet(renamedStepAtom);
  useHotkey(shortcuts.renameStep, () => rename(id), {
    enabled: !isLoading && name !== null,
  });
}
