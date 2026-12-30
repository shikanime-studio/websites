import { useAtomValue } from "@effect/atom-react";
import { AppSettings } from "@shikanime-studio/app/settings";
import { StudioFrame } from "@shikanime-studio/design";
import { StudioSettingsGroup } from "@shikanime-studio/design/settings";
import { useWords } from "../../i18n/messages";
import { ACCOUNTS_SITE } from "../../lib/config";
import { settingsSectionsAtom } from "../../lib/plugins/plugin-atoms";
import { Navbar } from "../navigation/Navbar";
import { TabBar } from "../navigation/TabBar";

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
  const sections = useAtomValue(settingsSectionsAtom);
  return (
    <StudioFrame header={<Navbar search={search} />} tabs={<TabBar />}>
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
