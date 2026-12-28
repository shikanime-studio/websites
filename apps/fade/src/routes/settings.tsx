import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "../components/SettingsPage";
import { workspaceSearch } from "../lib/address";

export const Route = createFileRoute("/settings")({
  component: Settings,
  validateSearch: workspaceSearch,
});

function Settings() {
  const { workspace } = Route.useSearch();
  const search = workspace ? `?workspace=${workspace}` : "";
  return (
    <SettingsPage
      address={`/settings${search}`}
      back={`/${search}`}
      plugins={`/plugins${search}`}
    />
  );
}
