import type { ScopeId } from "../scopes/scopes";
import type { Panel } from "./panel-atoms";
import type { EditGroup } from "./workspaces";
import { PreviewId } from "@shikanime-studio/design/tiles/panels";
import {
  Bookmark,
  Bug,
  CodeXml,
  GalleryHorizontal,
  History,
  Image,
  SquarePen,
  WandSparkles,
  Workflow,
} from "lucide-react";
import { AskPanel } from "../../components/ask/AskPanel";
import { StepGraph } from "../../components/edits/StepGraph";
import { VersionList } from "../../components/edits/VersionList";
import { EffectCode } from "../../components/effects/EffectCode";
import { ExportPanel } from "../../components/export/ExportPanel";
import { ExportSection } from "../../components/export/ExportSection";
import { GroupPanel } from "../../components/groups/GroupPanel";
import { PhotosPanel } from "../../components/photos/PhotosPanel";
import { PresetsPanel } from "../../components/presets/PresetsPanel";
import { ScopePanel } from "../../components/scopes/ScopePanel";
import { Troubleshooting } from "../../components/troubleshooting/Troubleshooting";
import { WatermarkChoices } from "../../components/watermark/WatermarkChoices";
import { PreviewPanel } from "../../components/workspace/PreviewPanel";
import { ToolPanel } from "../../components/workspace/ToolPanel";
import { isWritingAtom } from "../effects/write-effects";
import { ScopeIcons, toolIcon, WorkspaceIcons } from "../icons";
import { TroubleshootingId } from "../troubleshooting/troubleshooting";
import { isTroubleshootingAtom } from "../troubleshooting/troubleshooting-plugin";
import { WatermarkId } from "../watermark/watermark";
import { hasWatermarkAtom } from "../watermark/watermark-atoms";
import { libraryPanels } from "./library-panels";
import { AsideId, AsideOrder, SideWidth } from "./panels";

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
  width: SideWidth.right,
  height: 320,
  startsIn: "any",
  Show: GroupPanel,
});

/** One of the scopes, which were one panel before. */
const scopePanel = (
  id: ScopeId,
  spot: Pick<Panel, "order" | "tabOf">,
): Panel => ({
  id,
  title: `scope.${id}`,
  icon: ScopeIcons[id],
  was: "scopes",
  side: "right",
  places: ["edit"],
  stretch: 10,
  width: SideWidth.right,
  height: 200,
  startsIn: "medium",
  isFor: (photo) => photo?.mimeType?.startsWith("image/") ?? false,
  Show: () => <ScopePanel id={id} />,
  ...spot,
});

/**
 * The panels that Fade comes with: what is worked on at the left, the photos in
 * the middle over the steps, and what changes them at the right. Under that is
 * what is not for every photo, such as the export, folded until it is asked for.
 */
export const ownPanels: readonly Panel[] = [
  {
    id: PreviewId,
    title: "panel.preview",
    icon: Image,
    nameAmongAll: { title: "panel.photos", icon: GalleryHorizontal },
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
    id: TroubleshootingId,
    title: "trouble",
    icon: Bug,
    side: "left",
    places: ["edit"],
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
    id: "photos",
    title: "panel.photos",
    icon: GalleryHorizontal,
    side: "left",
    places: ["edit"],
    order: 10,
    stretch: 40,
    width: SideWidth.left,
    height: 240,
    startsIn: "wide",
    isForOne: true,
    Show: PhotosPanel,
  },
  {
    id: "versions",
    title: "panel.versions",
    icon: History,
    side: "left",
    places: ["edit"],
    order: 14,
    stretch: 30,
    width: SideWidth.left,
    height: 300,
    startsIn: "wide",
    isForOne: true,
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
    places: ["edit"],
    order: 16,
    stretch: 30,
    width: SideWidth.left,
    height: 400,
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
    height: 120,
    startsIn: "medium",
    Show: () => <StepGraph isPanel />,
  },
  {
    id: "presets",
    title: "presets",
    icon: Bookmark,
    tabOf: "steps",
    side: "bottom",
    places: ["edit"],
    order: 22,
    stretch: 20,
    width: 280,
    height: 120,
    startsIn: "medium",
    isFor: (photo) => photo?.mimeType?.startsWith("image/") ?? false,
    Show: PresetsPanel,
  },
  scopePanel("histogram", { order: 30 }),
  scopePanel("waveform", { order: 31, tabOf: "histogram" }),
  scopePanel("parade", { order: 32, tabOf: "histogram" }),
  scopePanel("vectorscope", { order: 33, tabOf: "histogram" }),
  {
    id: "tools",
    title: "place.edit",
    icon: SquarePen,
    side: "right",
    places: ["edit"],
    order: 50,
    stretch: 50,
    width: SideWidth.right,
    height: 320,
    startsIn: "any",
    Show: ToolPanel,
  },
  {
    id: "export",
    title: "workspace.export",
    icon: WorkspaceIcons.export,
    was: "exportTo",
    side: "right",
    places: ["edit"],
    order: AsideOrder,
    stretch: 50,
    width: SideWidth.right,
    height: 440,
    startsIn: "asked",
    Show: () => (
      <ExportPanel>
        <ExportSection />
      </ExportPanel>
    ),
  },
  {
    id: WatermarkId,
    title: "watermark",
    icon: toolIcon(WatermarkId),
    tabOf: AsideId,
    side: "right",
    places: ["edit"],
    order: AsideOrder + 2,
    stretch: 50,
    width: 280,
    height: 320,
    startsIn: "asked",
    isNeeded: hasWatermarkAtom,
    Show: () => (
      <ExportPanel>
        <WatermarkChoices />
      </ExportPanel>
    ),
  },
  groupPanel("frame", 60),
  groupPanel("effects", 70),
  groupPanel("color", 80),
  ...libraryPanels,
];
