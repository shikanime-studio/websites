import type { Version } from "../../lib/edits/edits";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import { useAtomSet } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import * as stylex from "@stylexjs/stylex";
import { Check, GitFork, Pin, StickyNote } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { VersionNote } from "./VersionNote";
import { VersionPreview } from "./VersionPreview";

const styles = stylex.create({
  name: {
    height: "auto",
    justifyContent: "flex-start",
    minWidth: 0,
    paddingBlock: 0,
    textAlign: "start",
    whiteSpace: "normal",
  },
  time: { paddingInline: spacingVars["--spacing-3"] },
});

interface VersionRowProps {
  readonly version: Version;
  /** What it is called, to the reader. */
  readonly label: string;
  readonly note: string;
  readonly isShown: boolean;
  readonly isPinned: boolean;
}

/** One version: shows it, pins it, forks from it, and has a note. */
export function VersionRow({
  version: { id, createdAt },
  label,
  note,
  isShown,
  isPinned,
}: VersionRowProps) {
  const [noteState, setNoteState] = useState<"closed" | "open">("closed");
  const dispatch = useAtomSet(editActionAtom);
  const time = new Intl.DateTimeFormat(formattingTag[useLanguage()], {
    dateStyle: "short",
    timeStyle: "short",
  });
  return (
    <li aria-current={isShown} className="flex flex-col">
      <Button
        width="100%"
        xstyle={styles.name}
        label={label}
        size="sm"
        variant={isShown ? "secondary" : "ghost"}
        onClick={() => dispatch({ _tag: "showVersion", version: id })}
      >
        <span className="flex min-w-0 items-center gap-2">
          <VersionPreview id={id} />
          <span className="line-clamp-2 min-w-0 pe-1 [overflow-wrap:anywhere]">
            {label}
          </span>
        </span>
      </Button>
      <div className="flex flex-wrap items-center justify-between">
        <Text type="label" color="secondary" xstyle={styles.time}>
          {time.format(createdAt)}
        </Text>
        <div className="flex shrink-0">
          <RowActions
            {...{ id, label, isPinned, noteState }}
            onNote={() =>
              setNoteState(noteState === "open" ? "closed" : "open")
            }
          />
        </div>
      </div>
      <VersionNote {...{ id, label, note, noteState }} />
    </li>
  );
}

interface RowActionsProps {
  readonly id: string;
  readonly label: string;
  readonly isPinned: boolean;
  readonly noteState: "closed" | "open";
  readonly onNote: () => void;
}

function RowActions({
  id,
  label,
  isPinned,
  noteState,
  onNote,
}: RowActionsProps) {
  const t = useWords();
  const dispatch = useAtomSet(editActionAtom);
  const isOpen = noteState === "open";
  const NoteIcon = isOpen ? Check : StickyNote;
  const actions = [
    {
      id: "pin",
      name: t(isPinned ? "version.unpin" : "version.pin", { version: label }),
      icon: <Pin className={`h-4 w-4 ${isPinned ? "fill-current" : ""}`} />,
      run: () =>
        dispatch({
          ...{ _tag: "pin", version: id },
          state: isPinned ? "unpinned" : "pinned",
        }),
    },
    {
      id: "note",
      name: t(isOpen ? "version.noteDone" : "version.note", { version: label }),
      icon: <NoteIcon className="h-4 w-4" />,
      run: onNote,
    },
    {
      id: "fork",
      name: t("version.forkFrom", { version: label }),
      icon: <GitFork className="h-4 w-4" />,
      run: () => dispatch({ _tag: "fork", version: id }),
    },
  ];
  return actions.map(({ id, name, icon, run }) => (
    <StudioIconButton
      key={id}
      icon={icon}
      label={name}
      size="sm"
      variant="ghost"
      onClick={run}
    />
  ));
}
