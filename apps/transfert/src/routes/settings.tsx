import { useStudioWords } from "@shikanime-studio/design/i18n";
import { AppSettings } from "@shikanime-studio/foundation/settings";
import { createFileRoute } from "@tanstack/react-router";
import { Schema } from "effect";
import { HardDrive } from "lucide-react";
import { StorageSettings } from "../components/storage/StorageSettings";
import { useAssistantSettings } from "../hooks/useAssistantSettings";
import { useWords } from "../i18n/messages";
import { ACCOUNTS_SITE } from "../lib/config";
import { settingsSearch } from "../lib/settings-search";

export const Route = createFileRoute("/settings")({
  validateSearch: Schema.toStandardSchemaV1(settingsSearch),
  component: SettingsPage,
});

function SettingsPage() {
  const t = useWords();
  const words = useStudioWords();
  const assistant = useAssistantSettings();
  return (
    <AppSettings
      above={[{ href: "/", label: words.home }]}
      accountsSite={ACCOUNTS_SITE}
      app="transfert"
      assistant={assistant}
      sections={[
        {
          id: "storage",
          title: t("storage.section"),
          hint: t("storage.title"),
          icon: <HardDrive size={16} strokeWidth={1.5} />,
          lede: t("storage.lead"),
          content: <StorageSettings />,
        },
      ]}
    />
  );
}
