import type { Panel } from "./panel-atoms";
import type { EditGroup } from "./workspaces";
import {
  ChartColumn,
  CodeXml,
  GalleryHorizontal,
  History,
  Workflow,
  Wrench,
} from "lucide-react";
import { StepGraph } from "../../components/edits/StepGraph";
import { VersionList } from "../../components/edits/VersionList";
import { EffectCode } from "../../components/effects/EffectCode";
import { Filmstrip } from "../../components/photos/Filmstrip";
import { PhotoGrid } from "../../components/photos/PhotoGrid";
import { ScopesPanel } from "../../components/scopes/ScopesPanel";
import { GroupPanel } from "../../components/workspace/GroupPanel";
import { ToolPanel } from "../../components/workspace/ToolPanel";
import { isWritingAtom } from "../effects/write-effects";
import { PlaceIcons, WorkspaceIcons } from "../icons";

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
  Show: () => <GroupPanel group={group} />,
});

/**
 * The panels that Fade comes with. In the Library the photos have the middle,
 * and there is nothing to edit.
 */
export const ownPanels: readonly Panel[] = [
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
    id: "versions",
    title: "panel.versions",
    icon: History,
    side: "left",
    places: ["edit"],
    order: 10,
    stretch: 40,
    width: 240,
    height: 240,
    startsIn: "wide",
    Show: () => (
      <div className="p-2">
        <VersionList />
      </div>
    ),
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
    Show: ({ isWide }) => <StepGraph shape={isWide ? "wide" : "tall"} />,
  },
  {
    id: "scopes",
    title: "panel.scopes",
    icon: ChartColumn,
    side: "right",
    places: ["edit"],
    order: 30,
    stretch: 10,
    width: 280,
    height: 300,
    startsIn: "medium",
    isFor: (photo) => photo?.mimeType?.startsWith("image/") ?? false,
    Show: () => <ScopesPanel className="h-full" />,
  },
  {
    id: "photos",
    title: "panel.photos",
    icon: GalleryHorizontal,
    side: "bottom",
    places: ["edit"],
    order: 40,
    stretch: 30,
    width: 280,
    height: 96,
    startsIn: "medium",
    Show: ({ isWide }) => (isWide ? <Filmstrip /> : <PhotoGrid />),
  },
  {
    id: "tools",
    title: "panel.tools",
    icon: Wrench,
    names: {
      library: { title: "place.library", icon: PlaceIcons.library },
      edit: { title: "place.edit", icon: PlaceIcons.edit },
    },
    side: "right",
    places: ["library", "edit"],
    order: 50,
    stretch: 50,
    width: 280,
    height: 320,
    startsIn: "any",
    Show: ToolPanel,
  },
  groupPanel("frame", 60),
  groupPanel("effects", 70),
  groupPanel("color", 80),
];
