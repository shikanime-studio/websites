import type { Sought } from "../../lib/workspace/sought-atoms";
import type { Workspace } from "../../lib/workspace/workspaces";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { GlobalLayerId } from "../../lib/edits/edits";
import { editActionAtom, selectedLayerAtom } from "../../lib/edits/edits-atoms";
import { panelOf } from "../../lib/workspace/library-panels";
import { soughtAtom } from "../../lib/workspace/sought-atoms";
import { StepToolId } from "../../lib/workspace/tools";
import { shownToolAtom } from "../../lib/workspace/workspace-atoms";
import { isEditGroup, placeOf } from "../../lib/workspace/workspaces";
import { useIsPhone } from "../useIsPhone";
import { usePanels } from "./usePanels";
import { useToolGroups } from "./useToolGroups";
import { useWorkspace } from "./useWorkspace";

/** Brings a tool, or one slider of it, on screen and gives it the focus. */
export function useGoToTool(): (workspace: Workspace, sought: Sought) => void {
  const { open } = useWorkspace();
  const { showTool: showInGroup } = useToolGroups();
  const { change } = usePanels();
  const isPhone = useIsPhone();
  const showTool = useAtomSet(shownToolAtom);
  const seek = useAtomSet(soughtAtom);
  const layer = useAtomValue(selectedLayerAtom);
  const dispatch = useAtomSet(editActionAtom);

  return (workspace, sought) => {
    // A split has no settings. The whole photo always does.
    if (!layer) dispatch({ _tag: "select", id: GlobalLayerId });
    // Each tool is a panel there, and a phone shows one at a time.
    if (workspace === "export") {
      open(workspace);
      change({ _tag: "reveal", place: placeOf(workspace), id: sought.tool });
      showTool({ workspace, tool: sought.tool });
      return;
    }
    // The step is with the tools, also when all groups are pulled out.
    const isInGroup = isEditGroup(workspace) && sought.tool !== StepToolId;
    if (isInGroup && !isPhone) {
      showInGroup(sought.tool);
    } else {
      open(workspace);
      // In the Library each tool is a panel, and in Edit they share one.
      const id = workspace === "library" ? panelOf(sought.tool) : "tools";
      change({ _tag: "reveal", place: placeOf(workspace), id });
    }
    showTool({ workspace, tool: sought.tool });
    // A phone shows one tool at a time, so it is on screen already.
    if (!isPhone || sought.param !== undefined) seek(sought);
  };
}
