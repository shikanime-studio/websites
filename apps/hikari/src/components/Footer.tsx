import { useTranslator } from "@astryxdesign/core/i18n";
import { StudioFooter } from "@shikanime-studio/design";

export function SiteFooter() {
  const t = useTranslator();

  return (
    <StudioFooter
      current="Hikari"
      note={t("landing.footerRights", {
        year: String(new Date().getFullYear()),
      })}
    />
  );
}
