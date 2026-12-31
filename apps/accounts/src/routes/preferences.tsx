import { useStudioWords } from "@shikanime-studio/design/i18n";
import { studioPageHead } from "@shikanime-studio/foundation/head";
import { AppSettings } from "@shikanime-studio/foundation/settings";
import { createFileRoute } from "@tanstack/react-router";
import { DeviceNews } from "../components/preferences/DeviceNews";
import { EmailNews } from "../components/preferences/EmailNews";
import { useAssistantSettings } from "../hooks/useAssistantSettings";
import { SITE } from "../lib/config";

/** Not under `/settings`, which is the account, for who is signed in. */
export const Route = createFileRoute("/preferences")({
  component: PreferencesPage,
  head: () => studioPageHead("settings", "Accounts"),
});

function PreferencesPage() {
  const words = useStudioWords();
  const assistant = useAssistantSettings();
  return (
    <AppSettings
      above={[{ href: "/settings", label: words.home }]}
      accountsSite={SITE}
      app="accounts"
      assistant={assistant}
      ownNews={
        <>
          <DeviceNews />
          <EmailNews />
        </>
      }
    />
  );
}
