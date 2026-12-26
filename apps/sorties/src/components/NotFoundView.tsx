import { Button } from "@astryxdesign/core/Button";
import { useTranslator } from "@astryxdesign/core/i18n";
import { StudioKicker } from "@shikanime-studio/design";

export function NotFoundView() {
  const t = useTranslator();
  return (
    <div className="studio-shell flex flex-col items-start gap-5 py-20 md:py-28">
      <StudioKicker>404</StudioKicker>
      <h1 className="studio-title">{t("notfound.title")}</h1>
      <p className="text-secondary">{t("notfound.body")}</p>
      <Button href="/" label={t("notfound.home")} variant="secondary" />
    </div>
  );
}
