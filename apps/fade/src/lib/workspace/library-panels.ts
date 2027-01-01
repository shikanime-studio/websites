import type { Panel } from "./panel-atoms";
import { PreviewId } from "@shikanime-studio/design/tiles/panels";
import { ListFilter } from "lucide-react";
import { FilterPanel } from "../../components/library/FilterPanel";
import { LibraryTool } from "../../components/library/LibraryTool";
import { toolIcon } from "../icons";
import { ownTools } from "./own-tools";
import { AsideId, AsideOrder, FilterId, SideWidth } from "./panels";
import { allToolsOf } from "./tools";

/** What was released before is seen with the project, and goes from Fade. */
const ReleasesId = "releases";

/** The panel that a tool of the Library is in. */
export const panelOf = (tool: string): string =>
  tool === ReleasesId ? "project" : tool;

/**
 * Each tool for all photos, as a panel. They wait folded with the export, so
 * that the photos have the room until someone asks for more.
 */
const toolPanels = allToolsOf(
  "library",
  ownTools.filter(({ id }) => id !== ReleasesId),
).flatMap(({ id, label, order, isFor }): readonly Panel[] => {
  // Only the modules are called by themselves, and none is in the Library.
  if (typeof label !== "string") return [];
  return [
    {
      ...{ id, title: label, icon: toolIcon(id), tabOf: AsideId },
      order: AsideOrder + order,
      ...{ side: "right", places: ["edit"], stretch: 10 },
      ...{ width: SideWidth.right, height: 260, startsIn: "asked" },
      ...(isFor && {
        isFor: (photo) => photo !== null && isFor(photo),
      }),
      Show: LibraryTool,
    },
  ];
});

export const libraryPanels: readonly Panel[] = [
  ...toolPanels,
  {
    ...{ id: FilterId, title: "filter", icon: ListFilter },
    // A key over the photos opens it, until it is given a place of its own.
    within: PreviewId,
    ...{ side: "left", places: ["edit"], order: 5, stretch: 10 },
    ...{ width: SideWidth.left, height: 260, startsIn: "any" },
    Show: FilterPanel,
  },
];
