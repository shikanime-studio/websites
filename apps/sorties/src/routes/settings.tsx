import { StudioSettings } from "@shikanime-studio/design/settings";
import { createFileRoute } from "@tanstack/react-router";
import { useWords } from "../i18n/messages";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const t = useWords();
  return <StudioSettings above={[{ href: "/", label: t("nav.sorties") }]} />;
}
