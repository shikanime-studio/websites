import { StudioPanel } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";

/** What the sortie is about, if someone wrote it down. */
export function Brief({ text }: { text: string | null }) {
  const t = useWords();
  return text ? (
    <StudioPanel label={t("detail.brief")}>
      <p className="whitespace-pre-wrap">{text}</p>
    </StudioPanel>
  ) : null;
}
