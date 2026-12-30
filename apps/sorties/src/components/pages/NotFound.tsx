import { StudioNotFound } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";

/** Says that a sortie may be gone, which the shared words don't know. */
export function NotFound() {
  const t = useWords();
  return <StudioNotFound body={t("notFound.body")} />;
}
