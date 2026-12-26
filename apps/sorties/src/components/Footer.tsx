import { useTranslator } from "@astryxdesign/core/i18n";
import { StudioFooter, StudioMark } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";

export function SiteFooter() {
  const t = useTranslator();
  return (
    <StudioFooter
      brand={{ name: "Sorties", href: "/", mark: <StudioMark size={24} /> }}
      links={[
        {
          href: "https://shikanime.studio",
          label: "Shikanime Studio ↗",
          external: true,
        },
        {
          href: "https://docs.shikanime.studio",
          label: `${t("landing.footerDocs")} ↗`,
          external: true,
        },
      ]}
      note={t("landing.footerRights", {
        year: String(new Date().getFullYear()),
      })}
      renderLink={RouterLink}
    />
  );
}
