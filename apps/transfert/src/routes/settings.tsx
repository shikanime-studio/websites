import { useStudioWords } from "@shikanime-studio/design/i18n";
import { studioPageHead } from "@shikanime-studio/foundation/head";
import { AppSettings } from "@shikanime-studio/foundation/settings";
import { createFileRoute } from "@tanstack/react-router";
import { useAssistantSettings } from "../hooks/useAssistantSettings";
import { ACCOUNTS_SITE } from "../lib/config";
import { settingsSearch } from "../lib/settings-search";

export const Route = createFileRoute("/settings")({
  validateSearch: settingsSearch,
  component: SettingsPage,
  head: () => studioPageHead("settings", "Transfert"),
});

function SettingsPage() {
  const words = useStudioWords();
  const assistant = useAssistantSettings();
  return (
    <AppSettings
      above={[{ href: "/", label: words.home }]}
      accountsSite={ACCOUNTS_SITE}
      app="transfert"
      assistant={assistant}
    />
  );
}
