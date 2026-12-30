import { useAtom } from "@effect/atom-react";
import { isMaskShownAtom } from "../../lib/edits/edits-atoms";
import { useKeymap } from "../useKeymap";

/** A key shows what the chosen step covers, and hides it again. */
export function useMaskKey() {
  const [isShown, setIsShown] = useAtom(isMaskShownAtom);
  useKeymap("toggleMask", () => setIsShown(!isShown));
}
