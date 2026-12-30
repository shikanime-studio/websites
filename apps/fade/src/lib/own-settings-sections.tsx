import type { SettingsSection } from "./settings-sections";
import { AskSettings } from "../components/ask/AskSettings";
import { AssistantSettings } from "../components/assistant/AssistantSettings";
import { CompatibilitySettings } from "../components/compatibility/CompatibilitySettings";
import { DriveSettings } from "../components/drive/DriveSettings";
import { PluginSettings } from "../components/plugins/PluginSettings";
import { ShortcutSettings } from "../components/shortcuts/ShortcutSettings";
import { TroubleshootingSettings } from "../components/troubleshooting/TroubleshootingSettings";

/** The settings that Fade comes with, each a plugin that adds a section. */
export const ownSettingsSections: readonly SettingsSection[] = [
  {
    ...{ id: "plugins", title: "plugins", order: 10 },
    render: (search) => <PluginSettings search={search} />,
  },
  {
    ...{ id: "shortcuts", title: "shortcuts", order: 15 },
    render: () => <ShortcutSettings />,
  },
  {
    ...{ id: "drive", title: "drive", order: 20 },
    render: () => <DriveSettings />,
  },
  {
    ...{ id: "ask", title: "ask", order: 25 },
    render: () => <AskSettings />,
  },
  {
    ...{ id: "assistant", title: "assistant", order: 30 },
    render: () => <AssistantSettings />,
  },
  {
    ...{ id: "compatibility", title: "compat", order: 40 },
    render: () => <CompatibilitySettings />,
  },
  {
    ...{ id: "troubleshooting", title: "trouble", order: 50 },
    render: () => <TroubleshootingSettings />,
  },
];
