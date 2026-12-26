import { useTranslator } from "@astryxdesign/core/i18n";
import { StudioFooter } from "@shikanime-studio/design";
import { LanguagePicker } from "./LanguagePicker";

export function SiteFooter() {
  const t = useTranslator();

  return (
    <StudioFooter
      actions={
        <div className="sm:hidden">
          <LanguagePicker />
        </div>
      }
      current="Hikari"
      note={t("landing.footerRights", {
        year: String(new Date().getFullYear()),
      })}
    />
  );
}
