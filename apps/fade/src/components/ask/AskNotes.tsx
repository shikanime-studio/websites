import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import {
  StudioSetting,
  StudioSettingsGroup,
  StudioSettingsRows,
} from "@shikanime-studio/design/settings";
import { Trash2 } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { notesAtom } from "../../lib/ask/notes";
import { forgetNoteAtom } from "../../lib/ask/skill-atoms";

/** What the assistant noted, to read and to strike out. */
export function AskNotes() {
  const t = useWords();
  const notes = useAtomValue(notesAtom);
  const forget = useAtomSet(forgetNoteAtom);
  return (
    <StudioSettingsGroup hint={t("notes.why")} level={3} title={t("notes")}>
      <div className="mt-2">
        {notes.length === 0 ? (
          <Text color="secondary">{t("notes.none")}</Text>
        ) : (
          <StudioSettingsRows>
            {notes.map(({ id, text }) => (
              <StudioSetting key={id} name={text}>
                <StudioIconButton
                  icon={<Trash2 aria-hidden className="h-4 w-4" />}
                  label={t("notes.forget", { text })}
                  onClick={() => forget(id)}
                  size="sm"
                  variant="ghost"
                />
              </StudioSetting>
            ))}
          </StudioSettingsRows>
        )}
      </div>
    </StudioSettingsGroup>
  );
}
