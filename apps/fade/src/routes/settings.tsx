import { useAtomInitialValues } from "@effect/atom-react";
import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "../components/settings/SettingsPage";
import { workspaceSearch } from "../lib/address";
import { ownSettingsSections } from "../lib/own-settings-sections";
import { ownSettingsSectionsAtom } from "../lib/settings-sections";
import { searchOf } from "../lib/workspace/workspaces";

export const Route = createFileRoute("/settings")({
  component: Settings,
  validateSearch: workspaceSearch,
});

function Settings() {
  useAtomInitialValues([[ownSettingsSectionsAtom, ownSettingsSections]]);
  const { workspace } = Route.useSearch();
  return <SettingsPage search={searchOf(workspace)} />;
}
