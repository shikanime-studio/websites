import { StudioSettings } from "@shikanime-studio/design/settings";
import { createFileRoute } from "@tanstack/react-router";
import { useWords } from "../i18n/messages";

/** Not under `/settings`, which is the account, for who is signed in. */
export const Route = createFileRoute("/preferences")({
  component: PreferencesPage,
});

function PreferencesPage() {
  const t = useWords();
  return (
    <StudioSettings above={[{ href: "/settings", label: t("nav.profile") }]} />
  );
}
