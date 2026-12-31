import { useStudioWords } from "@shikanime-studio/design/i18n";
import { AppSettings } from "@shikanime-studio/foundation/settings";
import { createFileRoute } from "@tanstack/react-router";
import { ACCOUNTS_SITE } from "../lib/config";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const words = useStudioWords();
  return (
    <AppSettings
      above={[{ href: "/", label: words.home }]}
      accountsSite={ACCOUNTS_SITE}
      app="support"
    />
  );
}
