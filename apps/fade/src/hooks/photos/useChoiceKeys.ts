import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { chooseAtom, isChoosingAtom } from "../../lib/photos/chosen-atoms";
import { isAmongPhotos } from "../../lib/shortcuts/among-photos";
import { shortcuts } from "../../lib/shortcuts/shortcuts";
import { chosenAtom } from "../../lib/ui-atoms";

/** One shortcut chooses all photos. Escape goes back to the one on screen. */
export function useChoiceKeys() {
  const choose = useAtomSet(chooseAtom);
  const isChoosing = useAtomValue(isChoosingAtom);
  const hasChosen = useAtomValue(chosenAtom).size > 0;

  useHotkey(shortcuts.chooseAll, () => choose("all"), {
    enabled: isAmongPhotos,
    // In a text field, these keys are for the text.
    ignoreInputs: true,
  });
  useHotkey("Escape", () => choose("none"), {
    enabled: () => (isChoosing || hasChosen) && isAmongPhotos(),
    ignoreInputs: true,
    // Letting go of what is dragged takes the same key.
    conflictBehavior: "allow",
  });
}
