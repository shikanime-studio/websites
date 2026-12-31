import type { Whereabouts } from "@shikanime-studio/foundation/pointing";
import type { Key } from "../../lib/pointing/marks";
import type { Workspace } from "../../lib/workspace/workspaces";
import { useAtomValue } from "@effect/atom-react";
import { NodeAttribute } from "@shikanime-studio/design/graph";
import {
  FoldedAttribute,
  PanelAttribute,
  TabAttribute,
} from "@shikanime-studio/design/tiles";
import * as Pointing from "@shikanime-studio/foundation/pointing";
import {
  KeyAttribute,
  SliderAttribute,
  sliderId,
  VersionAttribute,
} from "../../lib/pointing/marks";
import { projectIdOf } from "../../lib/projects/project-place";
import { currentPlaceAtom } from "../../lib/ui-atoms";
import { toolGroupsAtom } from "../../lib/workspace/group-atoms";
import { panelOf } from "../../lib/workspace/library-panels";
import { groupWith } from "../../lib/workspace/tool-groups";
import { StepToolId } from "../../lib/workspace/tools";
import {
  addressOf,
  editorAddress,
  isEditGroup,
  placeOf,
} from "../../lib/workspace/workspaces";
import { PhotoAttribute } from "../photos/usePhotoItems";
import { GroupTabAttribute, ToolAttribute } from "../workspace/useToolDrag";
import { useWorkspaceSearch } from "../workspace/useWorkspace";

/** A panel or a group of tools: open, behind a tab, or folded. */
const panel = (id: string): Whereabouts =>
  [PanelAttribute, TabAttribute, GroupTabAttribute, FoldedAttribute].map(
    (by) => ({ by, id }),
  );

const page = (href: string): Whereabouts => [Pointing.page(href)];

/** Where on the page each thing is that the search finds. */
export function useWhereabouts() {
  const groups = useAtomValue(toolGroupsAtom);
  const project = projectIdOf(useAtomValue(currentPlaceAtom));
  const search = useWorkspaceSearch();
  const place = (id: string) => page(editorAddress(project, addressOf(id)));

  return {
    panel,
    place,
    /** Another page of Fade, by what leads there. */
    page: (path: string) => page(path === "/" ? path : `${path}${search}`),
    key: (id: Key): Whereabouts => [{ by: KeyAttribute, id }],
    photo: (name: string): Whereabouts => [{ by: PhotoAttribute, id: name }],
    step: (id: string): Whereabouts => [
      { by: NodeAttribute, id },
      ...panel("steps"),
    ],
    version: (id: string): Whereabouts => [
      { by: VersionAttribute, id },
      ...panel("versions"),
      { by: KeyAttribute, id: "versions" },
    ],
    /** A tool, or one slider of it, and else the tab that it is behind. */
    tool: (workspace: Workspace, tool: string, param?: string): Whereabouts => {
      const group = groupWith(groups, tool)?.id;
      return [
        ...(param === undefined
          ? []
          : [{ by: SliderAttribute, id: sliderId(tool, param) }]),
        { by: ToolAttribute, id: tool },
        ...(group === undefined ? [] : panel(group)),
        // In the Library each tool is a panel of its own.
        ...(workspace === "library" ? panel(panelOf(tool)) : []),
        ...(isEditGroup(workspace) || tool === StepToolId
          ? panel("tools")
          : []),
        ...place(placeOf(workspace)),
      ];
    },
  };
}
