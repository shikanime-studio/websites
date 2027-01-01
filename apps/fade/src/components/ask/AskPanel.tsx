import { useAtomSet } from "@effect/atom-react";
import { useEffect } from "react";
import { isAskOpenAtom } from "../../lib/ask/ask-atoms";
import { AskHere } from "./AskHere";

/** The chat with the assistant in a panel. */
export function AskPanel() {
  const open = useAtomSet(isAskOpenAtom);
  useEffect(() => open(true), [open]);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <AskHere />
    </div>
  );
}
