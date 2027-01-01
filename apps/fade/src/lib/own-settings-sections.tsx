import type { SettingsSection } from "./settings-sections";
import { Bug, Cloud, Keyboard, Sparkles, WandSparkles } from "lucide-react";
import { AskSettings } from "../components/ask/AskSettings";
import { OwnAssistantSettings } from "../components/assistant/OwnAssistantSettings";
import { DriveSettings } from "../components/drive/DriveSettings";
import { ShortcutSettings } from "../components/shortcuts/ShortcutSettings";
import { TroubleshootingSettings } from "../components/troubleshooting/TroubleshootingSettings";
import { TroubleshootingId } from "./troubleshooting/troubleshooting";
import { isTroubleshootingAtom } from "./troubleshooting/troubleshooting-plugin";

/** The settings that Fade comes with, each a plugin that adds a section. */
export const ownSettingsSections: readonly SettingsSection[] = [
  {
    ...{ id: "shortcuts", title: "shortcuts" },
    ...{ lede: "shortcuts.why", icon: Keyboard, order: 15 },
    opens: { render: () => <ShortcutSettings /> },
  },
  {
    ...{ id: "drive", title: "drive", icon: Cloud },
    ...{ order: 20 },
    opens: { render: () => <DriveSettings /> },
  },
  {
    ...{ id: "ai", title: "ai", lede: "ai.why" },
    ...{ icon: WandSparkles, order: 25 },
    opens: { render: () => <AskSettings /> },
  },
  {
    // The section above leads there, and so does the sign in the header.
    ...{ id: "assistant", within: "ai", title: "assistant.connectOne" },
    ...{ lede: "assistant.why", icon: Sparkles },
    ...{ order: 30 },
    opens: { render: () => <OwnAssistantSettings /> },
  },
  {
    ...{ id: TroubleshootingId, title: "trouble" },
    ...{ icon: Bug, order: 50, isNeeded: isTroubleshootingAtom },
    opens: { render: () => <TroubleshootingSettings /> },
  },
];
