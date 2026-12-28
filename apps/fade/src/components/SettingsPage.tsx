import { useAtomValue } from "@effect/atom-react";
import { StudioFrame, StudioHeader } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import {
  StudioSettings,
  StudioSettingsGroup,
} from "@shikanime-studio/design/settings";
import { usePlaceLinks } from "../hooks/workspace/usePlaceLinks";
import { useWords } from "../i18n/messages";
import { settingsSectionsAtom } from "../lib/plugins/plugin-atoms";
import { AccountMenu } from "./AccountMenu";
import { FadePath } from "./FadePath";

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
  const back = `/${search}`;
  return (
    <StudioFrame
      header={
        <StudioHeader
          brand={{ name: "Fade", href: "/projects", active: false }}
          links={links}
          renderLink={(props) => <RouterLink {...props} />}
          settings={`/settings${search}`}
          user={<AccountMenu />}
        />
      }
    >
      <FadePath back={back} current={t("fade.settings")} />
      <StudioSettings>
        {sections.map(({ id, title, render }) => (
          <StudioSettingsGroup key={id} title={t(title)}>
            {render(search)}
          </StudioSettingsGroup>
        ))}
      </StudioSettings>
    </StudioFrame>
  );
}
