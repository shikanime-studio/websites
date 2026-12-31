import { useAtomInitialValues } from "@effect/atom-react";
import { studioPageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "../components/settings/SettingsPage";
import { settingsSearch } from "../lib/address";
import { ownSettingsSections } from "../lib/own-settings-sections";
import { ownSettingsSectionsAtom } from "../lib/settings-sections";
import { searchOf } from "../lib/workspace/workspaces";

export const Route = createFileRoute("/settings")({
  component: Settings,
  validateSearch: settingsSearch,
  head: () => studioPageHead("settings", "Fade"),
});

function Settings() {
  useAtomInitialValues([[ownSettingsSectionsAtom, ownSettingsSections]]);
  const { workspace } = Route.useSearch();
  return <SettingsPage search={searchOf(workspace)} />;
}
