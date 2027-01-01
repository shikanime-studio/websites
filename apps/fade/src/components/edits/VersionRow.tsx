import type { Version } from "../../lib/edits/edits";
import type { VersionExport } from "../../lib/edits/exports";
import type { NameState } from "./VersionKey";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import { useAtomSet } from "@effect/atom-react";
import { StudioContextMenu, StudioIconButton } from "@shikanime-studio/design";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import * as stylex from "@stylexjs/stylex";
import { Eye, Pencil } from "lucide-react";
import { useState } from "react";
import { useVersionActions } from "../../hooks/edits/useVersionActions";
import { useWords } from "../../i18n/messages";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { menuOf } from "../../lib/menu";
import { VersionAttribute } from "../../lib/pointing/marks";
import { ExportMark } from "./ExportMark";
import { VersionChanges } from "./VersionChanges";
import { VersionKey } from "./VersionKey";
import { VersionNote } from "./VersionNote";

const styles = stylex.create({
  time: { paddingInline: spacingVars["--spacing-3"] },
});

interface VersionRowProps {
  readonly version: Version;
  /** What it is called, to the reader. */
  readonly name: string;
  /** The same, with who made it. */
  readonly label: string;
  /** What changed in it, where its name does not say it. */
  readonly changes: readonly string[];
  readonly note: string;
  readonly exported: VersionExport | null;
  readonly isShown: boolean;
  readonly isPinned: boolean;
}

/** One version: shows, names, pins and forks it, and has a note. */
export function VersionRow({
  version,
  name,
  label,
  changes,
  note,
  exported,
  isShown,
  isPinned,
}: VersionRowProps) {
  const { id } = version;
  const t = useWords();
  const [noteState, setNoteState] = useState<"closed" | "open">("closed");
  const [nameState, setNameState] = useState<NameState>("shown");
  const dispatch = useAtomSet(editActionAtom);
  const show = () => dispatch({ _tag: "showVersion", version: id });
  const actions = useVersionActions({
    ...{ id, label, isPinned, noteState },
    onNote: () => setNoteState(noteState === "open" ? "closed" : "open"),
  });
  const more = useMore({
    isShown,
    show,
    rename: () => setNameState("renamed"),
  });
  return (
    <li aria-current={isShown} {...{ [VersionAttribute]: id }}>
      <StudioContextMenu
        label={t("version.more", { version: label })}
        items={menuOf([...more, ...actions])}
      >
        <div className="flex flex-col">
          <VersionKey
            {...{ version, name, label, isShown, isPinned, nameState }}
            onShow={show}
            onNameState={setNameState}
          />
          <VersionChanges label={label} changes={changes} />
          <Foot {...{ version, actions, isPinned }} />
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

/** What the menu has before the buttons: to see it, and to name it. */
function useMore({
  isShown,
  show,
  rename,
}: Pick<VersionRowProps, "isShown"> & {
  readonly show: () => void;
  readonly rename: () => void;
}) {
  const t = useWords();
  return [
    { label: t("version.show"), icon: Eye, isDisabled: isShown, run: show },
    { label: t("version.rename"), icon: Pencil, run: rename },
  ];
}

/** When it was made, and its buttons. */
function Foot({
  version,
  ...keys
}: Pick<VersionRowProps, "version"> & ActionKeysProps) {
  return (
    <div className="flex flex-wrap items-center justify-between">
      <MadeAt version={version} />
      <ActionKeys {...keys} />
    </div>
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

interface ActionKeysProps {
  readonly actions: ReturnType<typeof useVersionActions>;
  readonly isPinned: boolean;
}

function ActionKeys({ actions, isPinned }: ActionKeysProps) {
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
