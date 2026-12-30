import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { isTypedElsewhere } from "../../lib/keys";
import { chooseAtom, isChoosingAtom } from "../../lib/photos/chosen-atoms";
import { chosenAtom } from "../../lib/ui-atoms";
import { useKeydown } from "../useKeydown";

/** Control A chooses all photos, and Escape goes back to the one on screen. */
export function useChoiceKeys() {
  const choose = useAtomSet(chooseAtom);
  const isChoosing = useAtomValue(isChoosingAtom);
  const hasChosen = useAtomValue(chosenAtom).size > 0;

  useKeydown((event) => {
    const { key } = event;
    if (event.defaultPrevented || isTypedElsewhere(event)) return;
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
