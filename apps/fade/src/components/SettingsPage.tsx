import { Button } from "@astryxdesign/core/Button";
import { StudioFrame, StudioHeader } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import {
  StudioSetting,
  StudioSettings,
  StudioSettingsGroup,
} from "@shikanime-studio/design/settings";
import { usePlaceLinks } from "../hooks/workspace/usePlaceLinks";
import { useWords } from "../i18n/messages";
import { AccountMenu } from "./AccountMenu";
import { AssistantSettings } from "./assistant/AssistantSettings";
import { DriveSettings } from "./drive/DriveSettings";
import { FadePath } from "./FadePath";
import { PluginSettings } from "./plugins/PluginSettings";

/** What holds for all photos. The open ones stay open behind this page. */
export function SettingsPage({
  back,
  address,
}: {
  back: string;
  /** Of this page, for its own key in the header. */
  address: string;
}) {
  const t = useWords();
  const links = usePlaceLinks();
  return (
    <StudioFrame
      header={
        <StudioHeader
          brand={{ name: "Fade", href: "/projects", active: false }}
          links={links}
          renderLink={(props) => <RouterLink {...props} />}
          settings={address}
          user={<AccountMenu />}
        />
      }
    >
      <FadePath back={back} current={t("fade.settings")} />
      <StudioSettings>
        <StudioSettingsGroup title={t("plugins")}>
          <PluginSettings />
        </StudioSettingsGroup>
        <StudioSettingsGroup title={t("drive")}>
          <DriveSettings />
        </StudioSettingsGroup>
        <StudioSettingsGroup title={t("assistant")}>
          <AssistantSettings />
        </StudioSettingsGroup>
        <StudioSettingsGroup title={t("compat")}>
          <StudioSetting hint={t("compat.hint")} name={t("compat.here")}>
            <Button
              href="/compatibility"
              label={t("compat.see")}
              size="sm"
              variant="secondary"
            />
          </StudioSetting>
        </StudioSettingsGroup>
      </StudioSettings>
    </StudioFrame>
  );
}
