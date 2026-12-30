import type { Sought } from "../../lib/workspace/sought-atoms";
import type { Workspace } from "../../lib/workspace/workspaces";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { GlobalLayerId } from "../../lib/edits/edits";
import { editActionAtom, selectedLayerAtom } from "../../lib/edits/edits-atoms";
import { soughtAtom } from "../../lib/workspace/sought-atoms";
import { shownToolAtom } from "../../lib/workspace/workspace-atoms";
import { isEditGroup, placeOf } from "../../lib/workspace/workspaces";
import { useIsPhone } from "../useIsPhone";
import { useEditGroups } from "./useEditGroups";
import { usePanels } from "./usePanels";
import { useWorkspace } from "./useWorkspace";

/** Brings a tool, or one slider of it, on screen and gives it the focus. */
export function useGoToTool(): (workspace: Workspace, sought: Sought) => void {
  const { open } = useWorkspace();
  const { setOpen } = useEditGroups();
  const { change } = usePanels();
  const isPhone = useIsPhone();
  const showTool = useAtomSet(shownToolAtom);
  const seek = useAtomSet(soughtAtom);
  const layer = useAtomValue(selectedLayerAtom);
  const dispatch = useAtomSet(editActionAtom);

  return (workspace, sought) => {
    // A split has no settings. The whole photo always does.
    if (!layer) dispatch({ _tag: "select", id: GlobalLayerId });
    open(workspace);
    // It is all there is to see there.
    if (workspace === "export") return;
    if (isEditGroup(workspace)) setOpen(workspace, true);
    // The step is with the tools, also when all groups are pulled out.
    const isInGroup = isEditGroup(workspace) && sought.tool !== "step";
    if (workspace !== "library") {
      change({
        _tag: "reveal",
        place: placeOf(workspace),
        id: isInGroup ? workspace : "tools",
      });
    }
    showTool({ workspace, tool: sought.tool });
    // A phone shows one tool at a time, so it is on screen already.
    if (!isPhone || sought.param !== undefined) seek(sought);
  };
}
