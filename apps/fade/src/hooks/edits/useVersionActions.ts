import { useAtomSet } from "@effect/atom-react";
import { Check, GitFork, Pin, StickyNote } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { editActionAtom } from "../../lib/edits/edits-atoms";

interface VersionActionsProps {
  readonly id: string;
  readonly label: string;
  readonly isPinned: boolean;
  readonly noteState: "closed" | "open";
  readonly onNote: () => void;
}

/** The buttons of a version, which a right click offers too. */
export function useVersionActions({
  id,
  label,
  isPinned,
  noteState,
  onNote,
}: VersionActionsProps) {
  const t = useWords();
  const dispatch = useAtomSet(editActionAtom);
  const isOpen = noteState === "open";
  return [
    {
      id: "pin",
      label: t(isPinned ? "version.unpin" : "version.pin", { version: label }),
      icon: Pin,
      run: () =>
        dispatch({
          ...{ _tag: "pin", version: id },
          state: isPinned ? "unpinned" : "pinned",
        }),
    },
    {
      id: "note",
      label: t(isOpen ? "version.noteDone" : "version.note", {
        version: label,
      }),
      icon: isOpen ? Check : StickyNote,
      run: onNote,
    },
    {
      id: "fork",
      label: t("version.forkFrom", { version: label }),
      icon: GitFork,
      run: () => dispatch({ _tag: "fork", version: id }),
    },
  ];
}
