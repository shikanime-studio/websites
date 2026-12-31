import { Tooltip } from "@astryxdesign/core/Tooltip";
import {
  StudioApps,
  StudioMark,
  StudioSearchKey,
  StudioSearchLine,
  StudioSkip,
} from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { StudioSettingsPanel } from "@shikanime-studio/design/settings";
import { LateSearch } from "@shikanime-studio/foundation/search/late";
import { useOpenSearch } from "@shikanime-studio/foundation/search/open";
import { sections } from "../../data/sections";
import { addressOf } from "../../lib/addresses";
import { docsSite } from "../../lib/site";

const loadSearch = () => import("../search/DocsSearch");

/** The bar over every page, which leads to each section. */
export function SiteHeader({
  section,
}: {
  /** The path of the section on show. */
  section: string | undefined;
}) {
  const words = useStudioWords();
  const search = useOpenSearch();
  return (
    <header className="studio-header">
      <StudioSkip />
      <div className="studio-shell studio-header__bar">
        <div className="studio-brand">
          <Tooltip content={words.home}>
            <RouterLink
              aria-label={docsSite.name}
              className="studio-brand__home"
              href="/"
            >
              <StudioMark app="Docs" size={24} />
            </RouterLink>
          </Tooltip>
          <StudioApps current="Docs">
            <StudioSearchLine {...search} />
          </StudioApps>
        </div>
        <nav aria-label="Main" className="studio-header__links">
          {sections.map(({ path, label }) => (
            <RouterLink
              aria-current={path === section ? "page" : undefined}
              className="studio-nav-link"
              href={addressOf(path)}
              key={path}
            >
              {label}
            </RouterLink>
          ))}
        </nav>
        <div className="studio-header__actions">
          <StudioSearchKey {...search} />
          <StudioSettingsPanel language={docsSite.language} />
        </div>
      </div>
      <LateSearch load={loadSearch} />
    </header>
  );
}
