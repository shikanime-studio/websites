import type { Sought } from "../../lib/workspace/sought-atoms";
import type { Workspace } from "../../lib/workspace/workspaces";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { GlobalLayerId } from "../../lib/edits/edits";
import { editActionAtom, selectedLayerAtom } from "../../lib/edits/edits-atoms";
import { panelOf } from "../../lib/workspace/library-panels";
import { soughtAtom } from "../../lib/workspace/sought-atoms";
import { StepToolId } from "../../lib/workspace/tools";
import { shownToolAtom } from "../../lib/workspace/workspace-atoms";
import { isEditGroup } from "../../lib/workspace/workspaces";
import { useIsPhone } from "../useIsPhone";
import { usePanels } from "./usePanels";
import { useToolGroups } from "./useToolGroups";
import { useWorkspace } from "./useWorkspace";

/** Tools for a step share one panel, and each other one has its own. */
const panelWith = (workspace: Workspace, { tool }: Sought): string => {
  if (workspace === "export") return tool;
  return workspace === "library" ? panelOf(tool) : "tools";
};

/** Brings a tool, or one slider of it, on screen and gives it the focus. */
export function useGoToTool(): (workspace: Workspace, sought: Sought) => void {
  const { open } = useWorkspace();
  const { showTool: showInGroup } = useToolGroups();
  const { place, change } = usePanels();
  const isPhone = useIsPhone();
  const showTool = useAtomSet(shownToolAtom);
  const seek = useAtomSet(soughtAtom);
  const layer = useAtomValue(selectedLayerAtom);
  const dispatch = useAtomSet(editActionAtom);

  return (workspace, sought) => {
    // A split has no settings. The whole photo always does.
    if (!layer) dispatch({ _tag: "select", id: GlobalLayerId });
    // The step is with the tools, also when all groups are pulled out.
    const isInGroup = isEditGroup(workspace) && sought.tool !== StepToolId;
    // A phone shows one at a time.
    if (isPhone) open(workspace);
    else if (isInGroup) showInGroup(sought.tool);
    else change({ _tag: "reveal", place, id: panelWith(workspace, sought) });
    showTool({ workspace, tool: sought.tool });
    // It has no sliders to go to.
    if (workspace === "export") return;
    // A phone shows one tool at a time, so it is on screen already.
    if (!isPhone || sought.param !== undefined) seek(sought);
  };
}
