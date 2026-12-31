import { StudioLeavingLink } from "@shikanime-studio/design";
import { studioSite } from "@shikanime-studio/design/apps";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { legalAddress, legalPages } from "@shikanime-studio/design/legal";
import { usePageLanguage } from "@shikanime-studio/foundation/use-page-language";
import night from "../../assets/scenes/closing.webp?w=960;1920&format=avif;webp&withoutEnlargement&as=picture";
import { useWords } from "../../i18n/messages";
import { hakurei, source, touhou } from "../../lib/addresses";
import { Scene } from "../pictures/Scene";

/** The state of the game, and the notices. */
export function Closing() {
  const words = useWords();
  const shared = useStudioWords();
  const language = usePageLanguage(hakurei);
  return (
    <>
      <section aria-labelledby="closing-title" className="closing">
        <Scene picture={night} sizes="(orientation: portrait) 180vh, 100vw" />
        <div className="words">
          <h2 id="closing-title">{words["closing.title"]}</h2>
          <p>{words["closing.text"]}</p>
          <p className="ways">
            <StudioLeavingLink className="key" href={source}>
              {words["closing.follow"]}
            </StudioLeavingLink>
            <StudioLeavingLink className="quiet-link" href={touhou}>
              {words["closing.touhou"]}
            </StudioLeavingLink>
          </p>
        </div>
      </section>
      <footer className="imprint">
        <p>{words["closing.fan"]}</p>
        <nav aria-label={words["closing.studio"]}>
          <StudioLeavingLink href={studioSite.href}>
            {words["closing.studio"]}
          </StudioLeavingLink>
          {legalPages.map((page) => (
            <StudioLeavingLink href={legalAddress(page, language)} key={page}>
              {shared[`legal.${page}`]}
            </StudioLeavingLink>
          ))}
        </nav>
      </footer>
    </>
  );
}
