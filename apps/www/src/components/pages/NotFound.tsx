import { PageId, StudioKicker } from "@shikanime-studio/design";
import { pathIn } from "@shikanime-studio/design/i18n/paths";
import { RouterLink } from "@shikanime-studio/design/router";
import { usePageLanguage } from "@shikanime-studio/foundation/use-page-language";
import { useWords } from "../../i18n/messages";
import { studio } from "../../lib/addresses";

/** What stands at an address that has no page. */
export function NotFound() {
  const words = useWords();
  const language = usePageLanguage(studio);
  return (
    <main id={PageId} className="studio-blueprint lost">
      <title>{words["lost.title"]}</title>
      <meta content={words.description} name="description" />
      <div className="studio-shell lost__words">
        <StudioKicker index="404">{words["lost.kicker"]}</StudioKicker>
        <h1 className="studio-title">{words["lost.heading"]}</h1>
        <p className="studio-lede">{words["lost.lead"]}</p>
        <RouterLink
          className="studio-key studio-key--signal"
          href={pathIn(language, "/")}
        >
          {words["lost.home"]}
        </RouterLink>
      </div>
    </main>
  );
}
