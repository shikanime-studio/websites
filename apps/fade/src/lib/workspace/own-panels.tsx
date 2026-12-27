import type { Panel } from "./panel-atoms";
import {
  ChartColumn,
  GalleryHorizontal,
  History,
  Workflow,
  Wrench,
} from "lucide-react";
import { StepGraph } from "../../components/edits/StepGraph";
import { VersionList } from "../../components/edits/VersionList";
import { Filmstrip } from "../../components/photos/Filmstrip";
import { PhotoGrid } from "../../components/photos/PhotoGrid";
import { ScopesPanel } from "../../components/scopes/ScopesPanel";
import { ToolPanel } from "../../components/workspace/ToolPanel";
import { PlaceIcons } from "../icons";

/**
 * The panels that Fade comes with. What needs height, such as a list of
 * settings, can't be in the strip under the photo. In the Library the photos
 * have the middle, and there is nothing to edit.
 */
export const ownPanels: readonly Panel[] = [
  {
    id: "versions",
    title: "panel.versions",
    icon: History,
    docks: ["left", "right"],
    places: ["edit"],
    order: 10,
    stretch: 40,
    height: 240,
    startsIn: "wide",
    Show: () => (
      <div className="p-4">
        <VersionList />
      </div>
    ),
  },
  {
    id: "steps",
    title: "panel.steps",
    icon: Workflow,
    docks: ["bottom", "left", "right"],
    places: ["edit"],
    order: 20,
    stretch: 20,
    height: 148,
    startsIn: "medium",
    Show: StepGraph,
  },
  {
    id: "scopes",
    title: "panel.scopes",
    icon: ChartColumn,
    docks: ["right", "left"],
    places: ["edit"],
    order: 30,
    stretch: 10,
    height: 300,
    mostHeight: 900,
    startsIn: "medium",
    isFor: (photo) => photo?.mimeType?.startsWith("image/") ?? false,
    Show: () => <ScopesPanel className="h-full" />,
  },
  {
    id: "photos",
    title: "panel.photos",
    icon: GalleryHorizontal,
    docks: ["bottom", "left", "right"],
    places: ["edit"],
    order: 40,
    stretch: 30,
    height: 112,
    // Thumbnails are not made to be larger.
    mostHeight: 260,
    startsIn: "medium",
    Show: ({ dock }) => (dock === "bottom" ? <Filmstrip /> : <PhotoGrid />),
  },
  {
    id: "tools",
    title: "panel.tools",
    icon: Wrench,
    names: {
      library: { title: "place.library", icon: PlaceIcons.library },
      edit: { title: "place.edit", icon: PlaceIcons.edit },
    },
    docks: ["right", "left"],
    places: ["library", "edit"],
    order: 50,
    stretch: 50,
    height: 320,
    startsIn: "any",
    Show: ToolPanel,
  },
];
