import type { StudioListPlace } from "@shikanime-studio/design/list";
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
import { VersionAttribute } from "../../lib/pointing/marks";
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
  readonly place: StudioListPlace;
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
  place,
}: VersionRowProps) {
  const { id } = version;
  const t = useWords();
  const [noteState, setNoteState] = useState<"closed" | "open">("closed");
  const dispatch = useAtomSet(editActionAtom);
  const show = () => dispatch({ _tag: "showVersion", version: id });
  const actions = useVersionActions({
    ...{ id, label, isPinned, noteState },
    onNote: () => setNoteState(noteState === "open" ? "closed" : "open"),
  });
  const toShow = {
    ...{ label: t("version.show"), icon: Eye, isDisabled: isShown },
    run: show,
  };
  return (
    <li {...place} aria-current={isShown} {...{ [VersionAttribute]: id }}>
      <StudioContextMenu
        label={t("version.more", { version: label })}
        items={menuOf([toShow, ...actions])}
      >
        <div className="flex flex-col">
          <ShowKey {...{ version, label, isShown, isPinned }} onShow={show} />
          <div className="flex flex-wrap items-center justify-between">
            <MadeAt version={version} />
            <ActionKeys actions={actions} isPinned={isPinned} />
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

function ShowKey({
  version,
  label,
  isShown,
  isPinned,
  onShow,
}: Pick<VersionRowProps, "isPinned" | "isShown" | "label" | "version"> & {
  readonly onShow: () => void;
}) {
  return (
    <Button
      width="100%"
      xstyle={styles.name}
      label={label}
      size="sm"
      variant={isShown ? "secondary" : "ghost"}
      onClick={onShow}
    >
      <span className="flex min-w-0 items-center gap-2">
        <VersionPreview version={version} isPinned={isPinned} />
        <span className="line-clamp-2 min-w-0 pe-1 [overflow-wrap:anywhere]">
          {label}
        </span>
      </span>
    </Button>
  );
}

function MadeAt({ version }: Pick<VersionRowProps, "version">) {
  const time = new Intl.DateTimeFormat(formattingTag[useLanguage()], {
    dateStyle: "short",
    timeStyle: "short",
  });
  return (
    <Text type="label" color="secondary" xstyle={styles.time}>
      {time.format(version.createdAt)}
    </Text>
  );
}

function ActionKeys({
  actions,
  isPinned,
}: Pick<VersionRowProps, "isPinned"> & {
  readonly actions: ReturnType<typeof useVersionActions>;
}) {
  return (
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
  );
}
