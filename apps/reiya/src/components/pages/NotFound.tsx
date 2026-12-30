import { Button } from "@astryxdesign/core/Button";
import { StudioNotFound } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";

/** Reiya's own words for a page that is not there, and the way to its merch. */
export function NotFound() {
  const t = useWords();
  return (
    <StudioNotFound body={t("notFound.body")} title={t("notFound.title")}>
      <Button
        href="/explore"
        label={t("notFound.explore")}
        variant="secondary"
      />
    </StudioNotFound>
  );
}
