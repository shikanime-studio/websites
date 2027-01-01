import { useAtom } from "@effect/atom-react";
import { isAskOpenAtom } from "../../lib/ask/ask-atoms";
import { useWorkspace } from "../workspace/useWorkspace";

/**
 * Where one asks on a phone: a bar under the one photo that it is about. The
 * tools are in the same place, so the one closes the other.
 */
export function useAskBar() {
  const [isOpen, setIsOpen] = useAtom(isAskOpenAtom);
  const { middle, open, workspace } = useWorkspace();
  return {
    isOpen: isOpen && middle === "one" && workspace === undefined,
    open: () => {
      setIsOpen(true);
      open(undefined);
    },
    close: () => setIsOpen(false),
  };
}
