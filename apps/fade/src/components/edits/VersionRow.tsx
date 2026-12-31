import type { Version } from "../../lib/edits/edits";
import type { VersionExport } from "../../lib/edits/exports";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import { useAtomSet } from "@effect/atom-react";
import { StudioContextMenu, StudioIconButton } from "@shikanime-studio/design";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import * as stylex from "@stylexjs/stylex";
import { Eye } from "lucide-react";
import { useState } from "react";
import { useVersionActions } from "../../hooks/edits/useVersionActions";
import { useWords } from "../../i18n/messages";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { menuOf } from "../../lib/menu";
import { VersionAttribute } from "../../lib/pointing/whereabouts";
import { ExportMark } from "./ExportMark";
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
  readonly exported: VersionExport | null;
  readonly isShown: boolean;
  readonly isPinned: boolean;
}

/** One version: shows it, pins it, forks from it, and has a note. */
export function VersionRow({
  version,
  label,
  note,
  exported,
  isShown,
  isPinned,
}: VersionRowProps) {
  const { id, createdAt } = version;
  const t = useWords();
  const [noteState, setNoteState] = useState<"closed" | "open">("closed");
  const dispatch = useAtomSet(editActionAtom);
  const time = new Intl.DateTimeFormat(formattingTag[useLanguage()], {
    dateStyle: "short",
    timeStyle: "short",
  });
  const show = () => dispatch({ _tag: "showVersion", version: id });
  const actions = useVersionActions({
    ...{ id, label, isPinned, noteState },
    onNote: () => setNoteState(noteState === "open" ? "closed" : "open"),
  });
  return (
    <li aria-current={isShown} {...{ [VersionAttribute]: id }}>
      <StudioContextMenu
        label={t("version.more", { version: label })}
        items={menuOf([
          {
            ...{ label: t("version.show"), icon: Eye, isDisabled: isShown },
            run: show,
          },
          ...actions,
        ])}
      >
        <div className="flex flex-col">
          <Button
            width="100%"
            xstyle={styles.name}
            label={label}
            size="sm"
            variant={isShown ? "secondary" : "ghost"}
            onClick={show}
          >
            <span className="flex min-w-0 items-center gap-2">
              <VersionPreview version={version} isPinned={isPinned} />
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
              {actions.map(({ id, label, icon: Icon, run }) => (
                <StudioIconButton
                  key={id}
                  icon={
                    <Icon
                      className={`h-4 w-4 ${id === "pin" && isPinned ? "fill-current" : ""}`}
                    />
                  }
                  label={label}
                  size="sm"
                  variant="ghost"
                  onClick={run}
                />
              ))}
            </div>
          </div>
          {exported && <ExportMark {...exported} />}
          <VersionNote
            {...{ id, label, note, noteState }}
            onEdit={() => setNoteState("open")}
          />
        </div>
      </StudioContextMenu>
    </li>
  );
}
