import { StudioKicker, studioSite } from "@shikanime-studio/design";
import { pathIn } from "@shikanime-studio/design/i18n/paths";
import { usePageLanguage } from "@shikanime-studio/foundation/use-page-language";
import { useWords } from "../../i18n/messages";
import { links } from "../../lib/addresses";
import { handles, pageOf } from "../../lib/profiles";
import { LinkList } from "../profile/LinkList";

export function NotFound() {
  const words = useWords();
  const language = usePageLanguage(links);
  return (
    <>
      <title>{words["lost.title"]}</title>
      <meta content={words["lost.description"]} name="description" />
      <StudioKicker index="404">{words["lost.kicker"]}</StudioKicker>
      <h1 className="studio-title break-keep">{words["lost.heading"]}</h1>
      <p className="text-pretty">{words["lost.lead"]}</p>
      <LinkList
        links={[
          ...handles.map((handle) => ({
            icon: "face" as const,
            name: `@${handle}`,
            href: pathIn(language, pageOf(handle)),
          })),
          { icon: "studio", name: words["lost.site"], href: studioSite.href },
        ]}
      />
    </>
  );
}
