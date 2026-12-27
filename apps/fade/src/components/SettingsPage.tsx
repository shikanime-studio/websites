import { Button } from "@astryxdesign/core/Button";
import { StudioFrame, StudioHeader } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import {
  StudioSettings,
  StudioSettingsGroup,
} from "@shikanime-studio/design/settings";
import { ArrowLeft } from "lucide-react";
import { useIsWide } from "../hooks/useIsPhone";
import { useWords } from "../i18n/messages";
import { AccountMenu } from "./AccountMenu";
import { AssistantSettings } from "./assistant/AssistantSettings";
import { DriveSettings } from "./drive/DriveSettings";
import { PluginSettings } from "./plugins/PluginSettings";
import { usePlaceLinks } from "./workspace/place-links";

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
  const isWide = useIsWide();
  const links = usePlaceLinks();
  return (
    <StudioFrame
      header={
        <StudioHeader
          actions={
            <Button
              href={back}
              icon={<ArrowLeft className="h-4 w-4" />}
              isIconOnly={!isWide}
              label={t("fade.back")}
              size="sm"
              variant="secondary"
            />
          }
          brand={{ name: "Fade", href: back }}
          links={links}
          renderLink={(props) => <RouterLink {...props} />}
          settings={address}
          user={<AccountMenu />}
        />
      }
    >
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
      </StudioSettings>
    </StudioFrame>
  );
}
