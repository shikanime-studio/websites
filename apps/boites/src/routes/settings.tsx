import { AppSettings } from "@shikanime-studio/foundation/settings";
import { createFileRoute } from "@tanstack/react-router";
import { useAssistantSettings } from "../hooks/useAssistantSettings";
import { useWords } from "../i18n/messages";
import { ACCOUNTS_SITE } from "../lib/config";

export const Route = createFileRoute("/settings")({ component: SettingsPage });

function SettingsPage() {
  const t = useWords();
  const assistant = useAssistantSettings();
  return (
    <AppSettings
      above={[{ href: "/", label: t("nav.files") }]}
      accountsSite={ACCOUNTS_SITE}
      app="boites"
      assistant={assistant}
    />
  );
}
