import { Button } from "@astryxdesign/core/Button";
import { StudioNotFound } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";

/** A page that is not there, and the way to write to the studio. */
export function NotFound() {
  const t = useWords();
  return (
    <StudioNotFound body={t("notFound.body")} title={t("notFound.title")}>
      <Button href="/" label={t("notFound.home")} variant="secondary" />
    </StudioNotFound>
  );
}
