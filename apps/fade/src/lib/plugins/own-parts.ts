import type { PartModule } from "./modules";
import { Bot, Bug, FileDown, Keyboard, Stamp } from "lucide-react";
import { answeringSwitch } from "../ask/answering";
import { ownAnswering } from "../ask/own-answering";
import { ownAssistantTools } from "../assistant/assistant";
import { assistantSwitch } from "../assistant/assistant-tools";
import { exporterSwitch, ownExporters } from "../export/exporters";
import { partPage, TroubleshootingPage } from "../guide/guide-pages";
import { LayerIcons } from "../icons";
import { PeoplePluginId } from "../people/people";
import { ownViewers } from "../photos/own-viewers";
import { switchOf } from "../photos/viewer-atoms";
import { keymaps } from "../shortcuts/keymaps";
import { TroubleshootingId } from "../troubleshooting/troubleshooting";
import { WatermarkId } from "../watermark/watermark";

const isOptional = ({ isAlwaysOn }: { readonly isAlwaysOn: boolean }) =>
  !isAlwaysOn;

/**
 * What finds people, shows the files that are not photos, marks and writes
 * exports, answers an assistant, answers in Ask, says how Fade is doing, and
 * has the keys of other apps, but for those that Fade is of no use without.
 */
export const ownParts: readonly PartModule[] = [
  {
    ...{ _tag: "part", id: PeoplePluginId, switchId: PeoplePluginId },
    ...{ title: "module.people", name: PeoplePluginId, about: "hint.people" },
    ...{ icon: LayerIcons.people, tags: ["people"] },
    guide: partPage("people"),
  },
  ...ownViewers.filter(isOptional).map((viewer): PartModule => ({
    ...{ _tag: "part", id: switchOf(viewer), switchId: switchOf(viewer) },
    ...{ title: viewer.title, name: viewer.id, about: "plugins.aboutPreview" },
    ...{ icon: viewer.icon, tags: ["preview"] },
    guide: partPage("previews"),
  })),
  {
    ...{ _tag: "part", id: WatermarkId, switchId: WatermarkId },
    ...{ title: "watermark", name: WatermarkId, about: "watermark.about" },
    ...{ icon: Stamp, tags: ["export"] },
    guide: partPage("watermark"),
  },
  {
    ...{ _tag: "part", id: TroubleshootingId, switchId: TroubleshootingId },
    ...{ title: "trouble", name: TroubleshootingId, about: "trouble.about" },
    ...{ icon: Bug, tags: ["panel"] },
    guide: TroubleshootingPage,
  },
  ...ownExporters.filter(isOptional).map((exporter): PartModule => ({
    ...{ _tag: "part", id: `exporter.${exporter.extension}` },
    ...{ switchId: exporterSwitch(exporter), icon: FileDown },
    ...{ title: undefined, name: exporter.name, about: "plugins.aboutExport" },
    ...{ tags: ["export"], guide: partPage("export-formats") },
  })),
  ...ownAssistantTools.filter(isOptional).map((tool): PartModule => ({
    ...{ _tag: "part", id: assistantSwitch(tool) },
    ...{ switchId: assistantSwitch(tool), icon: Bot },
    ...{ title: tool.label, name: tool.id, about: "plugins.aboutAssistant" },
    ...{ tags: ["assistant"], guide: partPage("connected-assistants") },
  })),
  ...ownAnswering.map(({ id, title, name, icon }): PartModule => ({
    ...{ _tag: "part", id: answeringSwitch(id) },
    ...{ switchId: answeringSwitch(id), title, name, icon },
    ...{ about: "ask.aboutAnswering", tags: ["assistant"] },
    guide: partPage("answers-in-ask"),
  })),
  ...keymaps.map(({ id, name }): PartModule => ({
    ...{ _tag: "part", id, switchId: id, icon: Keyboard },
    ...{ title: undefined, name, about: "keymap.about", tags: ["keymap"] },
    guide: partPage("keys-of-other-apps"),
  })),
];
