import type { Panel } from "./panel-atoms";
import { PreviewId } from "@shikanime-studio/design/tiles/panels";
import { ListFilter } from "lucide-react";
import { FilterPanel } from "../../components/library/FilterPanel";
import { LibraryTool } from "../../components/library/LibraryTool";
import { toolIcon } from "../icons";
import { ownTools } from "./own-tools";
import { FilterId, SideWidth } from "./panels";
import { allToolsOf } from "./tools";

/** What was released before is seen with the project, and goes from Fade. */
const ReleasesId = "releases";

/** The panel that a tool of the Library is in. */
export const panelOf = (tool: string): string =>
  tool === ReleasesId ? "project" : tool;

/** What is known of one photo stands over what is done with all of them. */
const tabOf = (id: string): string | undefined => {
  if (id === "info" || id === "project") return undefined;
  return id === "camera" || id === "files" ? "info" : "project";
};

/**
 * Each tool of the Library, as a panel. They wait folded beside the photos,
 * which have the room until someone asks for more.
 */
const toolPanels = allToolsOf(
  "library",
  ownTools.filter(({ id }) => id !== ReleasesId),
).flatMap(({ id, label, order, isFor }): readonly Panel[] => {
  // Only the modules are called by themselves, and none is in the Library.
  if (typeof label !== "string") return [];
  const host = tabOf(id);
  return [
    {
      ...{ id, title: label, icon: toolIcon(id), order },
      ...{ side: "right", places: ["library"], stretch: 10 },
      ...{ width: SideWidth.right, height: 260, startsIn: "asked" },
      ...(host !== undefined && { tabOf: host }),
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
    ...{ side: "left", places: ["library"], order: 5, stretch: 10 },
    ...{ width: SideWidth.left, height: 260, startsIn: "any" },
    Show: FilterPanel,
  },
];
