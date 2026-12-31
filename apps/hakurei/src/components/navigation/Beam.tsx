import { Tooltip } from "@astryxdesign/core/Tooltip";
import { StudioSkip } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { pathIn } from "@shikanime-studio/design/i18n/paths";
import { RouterLink } from "@shikanime-studio/design/router";
import { StudioSettingsPanel } from "@shikanime-studio/design/settings";
import { usePageLanguage } from "@shikanime-studio/foundation/use-page-language";
import { useWords } from "../../i18n/messages";
import { game, hakurei } from "../../lib/addresses";

const sections = ["cards", "duel", "land", "story"] as const;

/**
 * The black upper beam of the torii. It stays when one has gone through, and
 * leads to the sections of the front page.
 */
export function Beam() {
  const words = useWords();
  const shared = useStudioWords();
  const language = usePageLanguage(hakurei);
  const home = pathIn(language, "/");
  return (
    <header className="beam">
      <StudioSkip />
      <Tooltip content={shared.home}>
        <RouterLink className="name written" href={home}>
          {game}
        </RouterLink>
      </Tooltip>
      <nav aria-label={words.sections} className="sections">
        {sections.map((section) => (
          <RouterLink href={`${home}#${section}`} key={section}>
            {words[`nav.${section}`]}
          </RouterLink>
        ))}
      </nav>
      <div className="settings">
        <StudioSettingsPanel language={language} page="/" />
      </div>
    </header>
  );
}
