import { useStudioWords } from "@shikanime-studio/design/i18n";
import { StudioSettings } from "@shikanime-studio/design/settings";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const words = useStudioWords();
  return <StudioSettings above={[{ href: "/", label: words.home }]} />;
}
