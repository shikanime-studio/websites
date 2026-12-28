import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { chooseAtom, isChoosingAtom } from "../../lib/photos/chosen-atoms";
import { chosenAtom } from "../../lib/ui-atoms";
import { useKeydown } from "../useKeydown";

const Elsewhere =
  "input:not([type=range]), textarea, [contenteditable], dialog, [role=dialog], [role=alertdialog], [role=menu], [role=listbox]";

/** Control A chooses all photos, and Escape goes back to the one on screen. */
export function useChoiceKeys() {
  const choose = useAtomSet(chooseAtom);
  const isChoosing = useAtomValue(isChoosingAtom);
  const hasChosen = useAtomValue(chosenAtom).size > 0;

  useKeydown((event) => {
    const { target, key } = event;
    if (event.defaultPrevented) return;
    if (target instanceof Element && target.closest(Elsewhere)) return;
    if (key === "Escape" && (isChoosing || hasChosen)) {
      choose("none");
      return;
    }
    const isCommand =
      (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey;
    if (!isCommand || key.toLowerCase() !== "a") return;
    event.preventDefault();
    choose("all");
  });
}
