import { StudioPanel } from "@shikanime-studio/design";
import { StickyNote } from "lucide-react";
import { useWords } from "../../i18n/messages";

/** The notes of who runs the sortie, for everyone else. */
export function Brief({ text }: { text: string | null }) {
  const t = useWords();
  return text ? (
    <StudioPanel icon={<StickyNote />} label={t("form.fieldNotes")}>
      <p className="whitespace-pre-wrap">{text}</p>
    </StudioPanel>
  ) : null;
}
