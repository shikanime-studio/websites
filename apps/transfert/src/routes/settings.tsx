import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { AppSettings } from "@shikanime-studio/app/settings";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { StudioSettingsGroup } from "@shikanime-studio/design/settings";
import { createFileRoute } from "@tanstack/react-router";
import { StorageChoice } from "../components/storage/StorageChoice";
import { useWords } from "../i18n/messages";
import { ACCOUNTS_SITE } from "../lib/config";

export const Route = createFileRoute("/settings")({
  // How connecting a Google Drive went, which leads back here.
  validateSearch: (search: { google?: unknown }): { google?: "refused" } =>
    search.google === "refused" ? { google: "refused" } : {},
  component: SettingsPage,
});

function SettingsPage() {
  const t = useWords();
  const words = useStudioWords();
  const user = useStudioUser();
  return (
    <AppSettings
      above={[{ href: "/", label: words.home }]}
      accountsSite={ACCOUNTS_SITE}
    >
      {user ? (
        <StudioSettingsGroup title={t("storage.title")}>
          <StorageChoice address="/settings" />
        </StudioSettingsGroup>
      ) : null}
    </AppSettings>
  );
}
