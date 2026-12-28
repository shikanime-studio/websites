import { Button } from "@astryxdesign/core/Button";
import { StudioKicker } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";

export function NotFound() {
  const t = useWords();
  return (
    <div className="studio-shell flex flex-col items-start gap-5 py-20 md:py-28">
      <StudioKicker>404</StudioKicker>
      <h1 className="studio-title">{t("notFound.title")}</h1>
      <p className="text-secondary">{t("notFound.body")}</p>
      <Button href="/" label={t("notFound.home")} variant="secondary" />
    </div>
  );
}
