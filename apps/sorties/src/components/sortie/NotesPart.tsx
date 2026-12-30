import { Button } from "@astryxdesign/core/Button";
import { TextArea } from "@astryxdesign/core/TextArea";
import { StudioPanel } from "@shikanime-studio/design";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useState } from "react";
import { useDetailCalls } from "../../hooks/useDetailCalls";
import { useWords } from "../../i18n/messages";

/** What to bring or where to meet, written by who runs the sortie. */
export function NotesPart({
  id,
  token,
  notes,
}: {
  id: string;
  token: string;
  notes: string | null;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const { isBusy, saveNotes } = useDetailCalls({ id, token });
  const [text, setText] = useState(notes ?? "");
  return (
    <StudioPanel label={t("form.fieldNotes")}>
      <form
        className="flex flex-col items-start gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void saveNotes(text);
        }}
      >
        <TextArea
          isLabelHidden
          label={t("form.fieldNotes")}
          onChange={setText}
          placeholder={t("form.fieldNotesPlaceholder")}
          rows={4}
          value={text}
          width="100%"
        />
        <Button
          isLoading={isBusy}
          label={t("notes.save")}
          type="submit"
          variant="secondary"
          {...onlineOnly}
        />
      </form>
    </StudioPanel>
  );
}
