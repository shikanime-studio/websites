import type { SettingsSection } from "./settings-sections";
import {
  Blocks,
  Bug,
  Cloud,
  Keyboard,
  MonitorSmartphone,
  Sparkles,
  WandSparkles,
} from "lucide-react";
import { AskSettings } from "../components/ask/AskSettings";
import { OwnAssistantSettings } from "../components/assistant/OwnAssistantSettings";
import { DeviceSettings } from "../components/devices/DeviceSettings";
import { DriveSettings } from "../components/drive/DriveSettings";
import { ShortcutSettings } from "../components/shortcuts/ShortcutSettings";
import { TroubleshootingSettings } from "../components/troubleshooting/TroubleshootingSettings";

/** The settings that Fade comes with, each a plugin that adds a section. */
export const ownSettingsSections: readonly SettingsSection[] = [
  {
    ...{ id: "plugins", title: "plugins", hint: "plugins.hint", icon: Blocks },
    ...{ group: "fade", order: 10 },
    opens: { page: "/plugins" },
  },
  {
    ...{ id: "shortcuts", title: "shortcuts", hint: "shortcuts.hint" },
    ...{ lede: "shortcuts.why", icon: Keyboard, group: "fade", order: 15 },
    opens: { render: () => <ShortcutSettings /> },
  },
  {
    ...{ id: "drive", title: "drive", hint: "drive.hint", icon: Cloud },
    ...{ group: "fade", order: 20 },
    opens: { render: () => <DriveSettings /> },
  },
  {
    ...{ id: "devices", title: "devices", hint: "devices.hint" },
    ...{ lede: "devices.why", icon: MonitorSmartphone, group: "fade" },
    order: 22,
    opens: { render: () => <DeviceSettings /> },
  },
  {
    ...{ id: "ask", title: "ask", hint: "ask.hint", lede: "ask.why" },
    ...{ icon: WandSparkles, group: "fade", order: 25 },
    opens: { render: () => <AskSettings /> },
  },
  {
    ...{ id: "assistant", title: "assistant", hint: "assistant.hint" },
    ...{ lede: "assistant.why", icon: Sparkles, group: "fade", order: 30 },
    opens: { render: () => <OwnAssistantSettings /> },
  },
  {
    ...{ id: "troubleshooting", title: "trouble", hint: "trouble.hint" },
    ...{ icon: Bug, group: "help", order: 50 },
    opens: { render: () => <TroubleshootingSettings /> },
  },
];
