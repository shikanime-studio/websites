import { Link } from "@astryxdesign/core/Link";
import {
  StudioSetting,
  StudioSettings,
  StudioSettingsGroup,
} from "@shikanime-studio/design/settings";
import { createFileRoute } from "@tanstack/react-router";
import { useWords } from "../i18n/messages";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const t = useWords();
  return (
    <StudioSettings above={[{ href: "/", label: t("nav.home") }]}>
      <StudioSettingsGroup title={t("settings.privacy")}>
        <StudioSetting name={t("user.privacy")}>
          <Link href="/privacy-notices">{t("privacy.title")}</Link>
        </StudioSetting>
      </StudioSettingsGroup>
    </StudioSettings>
  );
}
