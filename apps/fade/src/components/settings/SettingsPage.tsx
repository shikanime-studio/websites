import { useAtomValue } from "@effect/atom-react";
import { AppSettings } from "@shikanime-studio/app/settings";
import { StudioFrame, StudioHeader } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { StudioSettingsGroup } from "@shikanime-studio/design/settings";
import { usePlaceLinks } from "../../hooks/workspace/usePlaceLinks";
import { useWords } from "../../i18n/messages";
import { ACCOUNTS_SITE } from "../../lib/config";
import { settingsSectionsAtom } from "../../lib/plugins/plugin-atoms";
import { AccountMenu } from "../navigation/AccountMenu";
import { BackToPhotos } from "../navigation/BackToPhotos";
import { NewsMenu } from "../navigation/NewsMenu";

/**
 * An address can lead to one section, as `#compatibility`. Plugins add them
 * after the page is there, so the browser has looked for it too early.
 */
const showIfAsked = (section: HTMLElement | null) => {
  if (section && window.location.hash === `#${section.id}`) {
    section.scrollIntoView();
  }
};

/** What holds for all photos. The open ones stay open behind this page. */
export function SettingsPage({
  search,
}: {
  /** Of the address, to lead back to where one was. */
  search: string;
}) {
  const t = useWords();
  const links = usePlaceLinks();
  const sections = useAtomValue(settingsSectionsAtom);
  return (
    <StudioFrame
      header={
        <StudioHeader
          actions={<BackToPhotos search={search} />}
          brand={{ name: "Fade", href: "/projects", active: false }}
          links={links}
          news={<NewsMenu />}
          renderLink={(props) => <RouterLink {...props} />}
          settings={`/settings${search}`}
          user={<AccountMenu />}
        />
      }
    >
      <AppSettings accountsSite={ACCOUNTS_SITE}>
        {sections.map(({ id, title, render }) => (
          <div
            key={id}
            ref={showIfAsked}
            id={id}
            className="scroll-mt-[calc(env(safe-area-inset-top)+var(--studio-header-height)+1rem)]"
          >
            <StudioSettingsGroup title={t(title)}>
              {render(search)}
            </StudioSettingsGroup>
          </div>
        ))}
      </AppSettings>
    </StudioFrame>
  );
}
