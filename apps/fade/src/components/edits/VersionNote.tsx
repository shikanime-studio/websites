import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import { useAtomSet } from "@effect/atom-react";
import { StudioEditableMark } from "@shikanime-studio/design";
import * as stylex from "@stylexjs/stylex";
import { useWords } from "../../i18n/messages";
import { editActionAtom } from "../../lib/edits/edits-atoms";

const styles = stylex.create({
  note: {
    overflowWrap: "anywhere",
    paddingInline: spacingVars["--spacing-3"],
    whiteSpace: "pre-wrap",
  },
});

interface VersionNoteProps {
  readonly id: string;
  readonly label: string;
  readonly note: string;
  readonly noteState: "closed" | "open";
  readonly onEdit: () => void;
}

/**
 * What is written on a version. A double click on it is to change it, and it is
 * saved while it is typed.
 */
export function VersionNote({
  id,
  label,
  note,
  noteState,
  onEdit,
}: VersionNoteProps) {
  const t = useWords();
  const dispatch = useAtomSet(editActionAtom);
  if (noteState === "open") {
    return (
      <TextArea
        hasAutoFocus
        isLabelHidden
        label={t("version.note", { version: label })}
        placeholder={t("version.notePlaceholder")}
        rows={2}
        value={note}
        onChange={(text) => dispatch({ _tag: "note", version: id, text })}
      />
    );
  }
  if (note.trim() === "") return null;
  return (
    <div className="touch-manipulation" onDoubleClick={onEdit}>
      <Text type="supporting" xstyle={styles.note}>
        <StudioEditableMark>{note.trim()}</StudioEditableMark>
      </Text>
    </div>
  );
}
