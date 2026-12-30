import { Button } from "@astryxdesign/core/Button";
import { TextArea } from "@astryxdesign/core/TextArea";
import { StudioPanel } from "@shikanime-studio/design";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { StickyNote } from "lucide-react";
import { useEffect, useEffectEvent } from "react";
import { useDetailCalls } from "../../hooks/useDetailCalls";
import { useFormDraft } from "../../hooks/useFormDraft";
import { useWords } from "../../i18n/messages";
import { formDrafts } from "../../lib/draft";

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
  const saved = notes ?? "";
  const {
    value: text,
    isKept,
    change,
    forget,
  } = useFormDraft(formDrafts.notes(token), saved);
  // Read back after it was saved, it is no draft any more.
  const isRead = isKept && text === saved;
  const onRead = useEffectEvent(forget);
  useEffect(() => {
    if (isRead) onRead();
  }, [isRead]);
  return (
    <StudioPanel icon={<StickyNote />} label={t("form.fieldNotes")}>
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
          onChange={(next) => {
            change(() => next);
          }}
          placeholder={t("form.fieldNotesPlaceholder")}
          rows={3}
          value={text}
          width="100%"
        />
        {text.trim() === saved.trim() ? null : (
          <Button
            isLoading={isBusy}
            label={t("notes.save")}
            type="submit"
            variant="secondary"
            {...onlineOnly}
          />
        )}
      </form>
    </StudioPanel>
  );
}
