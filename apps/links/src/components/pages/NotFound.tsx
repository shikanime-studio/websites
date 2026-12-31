import { StudioKicker, studioSite } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { handles, pageOf } from "../../lib/profiles";
import { LinkList } from "../profile/LinkList";
import { NarrowPage } from "./NarrowPage";

/** An address where nobody has a page, and pages that are there. */
export function NotFound() {
  const t = useWords();
  return (
    <NarrowPage>
      <title>{t("lost.title")}</title>
      <StudioKicker index="404">{t("lost.kicker")}</StudioKicker>
      <h1 className="studio-title break-keep">{t("lost.heading")}</h1>
      <p className="text-pretty">{t("lost.lead")}</p>
      <LinkList
        links={[
          ...handles.map((handle) => ({
            icon: "face" as const,
            name: `@${handle}`,
            href: pageOf(handle),
          })),
          { icon: "studio", name: t("lost.site"), href: studioSite.href },
        ]}
      />
    </NarrowPage>
  );
}
