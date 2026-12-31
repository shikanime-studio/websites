import { useAtomSet } from "@effect/atom-react";
import { useEffect } from "react";
import { isAskOpenAtom } from "../../lib/ask/ask-atoms";
import { Asking } from "./Asking";

/** Asking for an edit in a panel. */
export function AskPanel() {
  const open = useAtomSet(isAskOpenAtom);
  useEffect(() => open(true), [open]);
  return (
    <div className="flex flex-col gap-2 p-3">
      <Asking />
    </div>
  );
}
