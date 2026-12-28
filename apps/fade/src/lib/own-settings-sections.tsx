import type { SettingsSection } from "./settings-sections";
import { AssistantSettings } from "../components/assistant/AssistantSettings";
import { CompatibilitySettings } from "../components/compatibility/CompatibilitySettings";
import { DriveSettings } from "../components/drive/DriveSettings";
import { PluginSettings } from "../components/plugins/PluginSettings";

/** The settings that Fade comes with, each a plugin that adds a section. */
export const ownSettingsSections: readonly SettingsSection[] = [
  {
    ...{ id: "plugins", title: "plugins", order: 10 },
    render: (search) => <PluginSettings search={search} />,
  },
  {
    ...{ id: "drive", title: "drive", order: 20 },
    render: () => <DriveSettings />,
  },
  {
    ...{ id: "assistant", title: "assistant", order: 30 },
    render: () => <AssistantSettings />,
  },
  {
    ...{ id: "compatibility", title: "compat", order: 40 },
    render: () => <CompatibilitySettings />,
  },
];
