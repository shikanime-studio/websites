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
import { toolGroupsAtom } from "../../lib/workspace/group-atoms";
import { panelOf } from "../../lib/workspace/info-tools";
import { toolOfModule } from "../../lib/workspace/joined-tools";
import { groupWith } from "../../lib/workspace/tool-groups";
import { StepToolId } from "../../lib/workspace/tools";
import { isEditGroup } from "../../lib/workspace/workspaces";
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
  const search = useWorkspaceSearch();

  return {
    panel,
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
      const whole = toolOfModule(tool);
      const group = groupWith(groups, whole)?.id;
      return [
        ...(param === undefined
          ? []
          : [{ by: SliderAttribute, id: sliderId(tool, param) }]),
        { by: ToolAttribute, id: whole },
        ...(group === undefined ? [] : panel(group)),
        // Those for all photos each have a panel of their own.
        ...(workspace === "library" ? panel(panelOf(tool)) : []),
        ...(workspace === "export" ? panel(tool) : []),
        ...(isEditGroup(workspace) || tool === StepToolId
          ? panel("tools")
          : []),
      ];
    },
  };
}
