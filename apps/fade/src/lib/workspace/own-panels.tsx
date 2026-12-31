import type { ScopeId } from "../scopes/scopes";
import type { Panel } from "./panel-atoms";
import type { EditGroup } from "./workspaces";
import {
  Bookmark,
  Bug,
  CodeXml,
  GalleryHorizontal,
  History,
  Image,
  Send,
  SlidersHorizontal,
  WandSparkles,
  Workflow,
  Wrench,
} from "lucide-react";
import { AskPanel } from "../../components/ask/AskPanel";
import { StepGraph } from "../../components/edits/StepGraph";
import { VersionList } from "../../components/edits/VersionList";
import { EffectCode } from "../../components/effects/EffectCode";
import { ExportPanel } from "../../components/export/ExportPanel";
import { FileChoices } from "../../components/export/FileChoices";
import { RareChoices } from "../../components/export/RareChoices";
import { SaveAndSend } from "../../components/export/SaveAndSend";
import { GroupPanel } from "../../components/groups/GroupPanel";
import { Filmstrip } from "../../components/photos/Filmstrip";
import { PhotoGrid } from "../../components/photos/PhotoGrid";
import { PresetsPanel } from "../../components/presets/PresetsPanel";
import { ScopePanel } from "../../components/scopes/ScopePanel";
import { Troubleshooting } from "../../components/troubleshooting/Troubleshooting";
import { WatermarkChoices } from "../../components/watermark/WatermarkChoices";
import { PreviewPanel } from "../../components/workspace/PreviewPanel";
import { ToolPanel } from "../../components/workspace/ToolPanel";
import { isWritingAtom } from "../effects/write-effects";
import { PlaceIcons, ScopeIcons, toolIcon, WorkspaceIcons } from "../icons";
import { isTroubleshootingAtom } from "../troubleshooting/troubleshooting-atoms";
import { WatermarkId } from "../watermark/watermark";
import { hasWatermarkAtom } from "../watermark/watermark-atoms";
import { libraryPanels } from "./library-panels";
import { PreviewId } from "./panels";

/** A group of tools: a part of the tools, until it is pulled out of them. */
const groupPanel = (group: EditGroup, order: number): Panel => ({
  id: group,
  title: `workspace.${group}`,
  icon: WorkspaceIcons[group],
  within: "tools",
  side: "right",
  places: ["edit"],
  order,
  // What is left of the tools needs less room.
  stretch: order,
  width: 280,
  height: 320,
  startsIn: "any",
  Show: GroupPanel,
});

/** One of the scopes, which were one panel before. */
const scopePanel = (
  id: ScopeId,
  spot: Pick<Panel, "order" | "height" | "tabOf">,
): Panel => ({
  id,
  title: `scope.${id}`,
  icon: ScopeIcons[id],
  was: "scopes",
  side: "right",
  places: ["edit"],
  stretch: 10,
  width: 280,
  startsIn: "medium",
  isFor: (photo) => photo?.mimeType?.startsWith("image/") ?? false,
  Show: () => <ScopePanel id={id} />,
  ...spot,
});

/**
 * The panels that Fade comes with. In the Library the photos have the middle,
 * and its tools are around them.
 */
export const ownPanels: readonly Panel[] = [
  {
    id: PreviewId,
    title: "panel.preview",
    icon: Image,
    names: { library: { title: "panel.photos", icon: GalleryHorizontal } },
    // It is there from the start, and takes the room that is left.
    ...{ side: "top", order: 0, stretch: 100, width: 280, height: 320 },
    startsIn: "any",
    Show: PreviewPanel,
  },
  {
    id: "code",
    title: "effects.code",
    icon: CodeXml,
    side: "left",
    places: ["edit"],
    order: 5,
    stretch: 60,
    width: 420,
    height: 360,
    startsIn: "any",
    isNeeded: isWritingAtom,
    Show: () => <EffectCode />,
  },
  {
    id: "troubleshooting",
    title: "trouble",
    icon: Bug,
    side: "left",
    places: ["library", "edit", "export"],
    order: 8,
    stretch: 50,
    width: 300,
    height: 320,
    startsIn: "any",
    isNeeded: isTroubleshootingAtom,
    Show: () => (
      <div className="p-3">
        <Troubleshooting />
      </div>
    ),
  },
  {
    id: "versions",
    title: "panel.versions",
    icon: History,
    side: "left",
    places: ["edit", "export"],
    order: 10,
    stretch: 40,
    width: 270,
    height: 240,
    startsIn: "wide",
    Show: () => (
      <div className="p-2">
        <VersionList />
      </div>
    ),
  },
  {
    id: "ask",
    title: "panel.ask",
    icon: WandSparkles,
    tabOf: "versions",
    side: "left",
    places: ["edit", "export"],
    order: 12,
    stretch: 40,
    width: 270,
    height: 240,
    startsIn: "asked",
    Show: AskPanel,
  },
  {
    id: "steps",
    title: "panel.steps",
    icon: Workflow,
    side: "bottom",
    places: ["edit"],
    order: 20,
    stretch: 20,
    width: 280,
    height: 116,
    startsIn: "medium",
    Show: () => <StepGraph isPanel />,
  },
  scopePanel("histogram", { order: 30, height: 140 }),
  scopePanel("waveform", { order: 31, height: 140, tabOf: "histogram" }),
  scopePanel("parade", { order: 32, height: 140, tabOf: "histogram" }),
  // A circle needs more height than a strip.
  scopePanel("vectorscope", { order: 33, height: 200 }),
  {
    id: "photos",
    title: "panel.photos",
    icon: GalleryHorizontal,
    side: "bottom",
    places: ["edit", "export"],
    order: 40,
    stretch: 30,
    width: 280,
    height: 96,
    startsIn: "medium",
    Show: ({ isWide }) => (isWide ? <Filmstrip /> : <PhotoGrid />),
  },
  {
    id: "presets",
    title: "presets",
    icon: Bookmark,
    tabOf: "photos",
    side: "bottom",
    places: ["edit"],
    order: 42,
    stretch: 30,
    width: 280,
    height: 120,
    startsIn: "medium",
    isFor: (photo) => photo?.mimeType?.startsWith("image/") ?? false,
    Show: PresetsPanel,
  },
  {
    id: "tools",
    title: "panel.tools",
    icon: Wrench,
    names: { edit: { title: "place.edit", icon: PlaceIcons.edit } },
    side: "right",
    places: ["edit"],
    order: 50,
    stretch: 50,
    width: 280,
    height: 320,
    startsIn: "any",
    Show: ToolPanel,
  },
  {
    id: "export",
    title: "workspace.export",
    icon: WorkspaceIcons.export,
    side: "right",
    places: ["export"],
    order: 55,
    stretch: 50,
    width: 280,
    height: 320,
    startsIn: "any",
    Show: () => (
      <ExportPanel>
        <FileChoices />
      </ExportPanel>
    ),
  },
  {
    id: "exportMore",
    title: "panel.more",
    icon: SlidersHorizontal,
    tabOf: "export",
    side: "right",
    places: ["export"],
    order: 56,
    stretch: 50,
    width: 280,
    height: 320,
    startsIn: "any",
    Show: () => (
      <ExportPanel>
        <RareChoices />
      </ExportPanel>
    ),
  },
  {
    id: WatermarkId,
    title: "watermark",
    icon: toolIcon(WatermarkId),
    tabOf: "export",
    side: "right",
    places: ["export"],
    order: 57,
    stretch: 50,
    width: 280,
    height: 320,
    startsIn: "any",
    isNeeded: hasWatermarkAtom,
    Show: () => (
      <ExportPanel>
        <WatermarkChoices />
      </ExportPanel>
    ),
  },
  {
    id: "exportTo",
    title: "export.to",
    icon: Send,
    side: "right",
    places: ["export"],
    order: 58,
    stretch: 20,
    width: 280,
    height: 200,
    startsIn: "any",
    Show: () => (
      <ExportPanel>
        <SaveAndSend />
      </ExportPanel>
    ),
  },
  groupPanel("frame", 60),
  groupPanel("effects", 70),
  groupPanel("color", 80),
  ...libraryPanels,
];
