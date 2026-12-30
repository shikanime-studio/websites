import type { Doing } from "../../lib/files/doing";
import type { Shown } from "../../lib/files/folder";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { useState } from "react";
import { doingIn, knownAs } from "../../lib/files/doing";

/**
 * The window that is open for a file or folder of these. Another name and
 * another folder are in the address. The question before something goes for good
 * is not: only who asked for it here is asked.
 */
export function useDoing(entries: readonly Shown[]) {
  const [rename, openRename] = useWindowInAddress("rename");
  const [move, openMove] = useWindowInAddress("move");
  const [discarded, setDiscarded] = useState<Shown | null>(null);
  const doing: Doing | null = discarded
    ? { what: "discard", entry: discarded }
    : doingIn({ rename, move }, entries);

  const start = ({ what, entry }: Doing) => {
    switch (what) {
      case "rename":
        return openRename(knownAs(entry));
      case "move":
        return openMove(knownAs(entry));
      case "discard":
        return setDiscarded(entry);
    }
  };
  const stop = () => {
    if (discarded) setDiscarded(null);
    else if (rename !== null) openRename(null);
    else if (move !== null) openMove(null);
  };
  return { doing, start, stop };
}
