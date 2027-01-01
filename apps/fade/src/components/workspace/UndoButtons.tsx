import type { Way } from "../../lib/edits/trail";
import { StudioIconButton } from "@shikanime-studio/design";
import { Redo2, Undo2 } from "lucide-react";
import { useUndo } from "../../hooks/edits/useUndo";
import { useKeyTip } from "../../hooks/shortcuts/useKeyTip";
import { useWords } from "../../i18n/messages";

const Ways = {
  back: { Icon: Undo2, label: "undo", shortcut: "undo" },
  forth: { Icon: Redo2, label: "redo", shortcut: "redo" },
} as const;

/** Undo and redo, which fingers have no keys for. */
export const UndoButtons = () => (
  <>
    <UndoButton way="back" />
    <UndoButton way="forth" />
  </>
);

function UndoButton({ way }: { way: Way }) {
  const { Icon, label, shortcut } = Ways[way];
  const t = useWords();
  const tip = useKeyTip();
  const { run, ...state } = useUndo(way);
  return (
    <StudioIconButton
      {...state}
      icon={<Icon />}
      label={t(label)}
      tooltip={tip(shortcut, t(label))}
      onClick={run}
      size="sm"
      variant="ghost"
    />
  );
}
