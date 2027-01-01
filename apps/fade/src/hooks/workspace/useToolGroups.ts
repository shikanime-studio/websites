import type { Spot } from "@shikanime-studio/design/tiles/grid";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { spaceOf } from "@shikanime-studio/design/tiles/grid";
import { holdCropAtom } from "../../lib/crop/hold-crop";
import { settingActionAtom, settingsAtom } from "../../lib/settings";
import { toolGroupsAtom } from "../../lib/workspace/group-atoms";
import { groupWith, isOwnGroup } from "../../lib/workspace/tool-groups";
import { frameToolAtom } from "../../lib/workspace/workspace-atoms";
import { isEditGroup } from "../../lib/workspace/workspaces";
import { usePanels } from "./usePanels";
import { useWorkspace } from "./useWorkspace";

/** The groups of tools in Edit, which one the tools show, and what changes it. */
export function useToolGroups() {
  const { workspace, place, openPlace } = useWorkspace();
  const { grid, change } = usePanels();
  const { shownGroup, openModules } = useAtomValue(settingsAtom);
  const setSetting = useAtomSet(settingActionAtom);
  const holdFrameTool = useAtomSet(frameToolAtom);
  const holdCrop = useAtomSet(holdCropAtom);
  const [groups, changeGroup] = useAtom(toolGroupsAtom);

  /** Those that are no panel of their own. */
  const inside = groups.filter(({ id }) => !spaceOf(grid, id));
  // The address may ask for one. Without that, it is the last that was shown.
  const wanted = isEditGroup(workspace) ? workspace : (shownGroup ?? "color");
  const shown = inside.find(({ id }) => id === wanted) ?? inside[0];

  /** Have a group seen, in the tools or in its own panel. */
  const show = (id: string) => {
    // The button that ends it would be out of sight.
    const isInside = inside.some((group) => group.id === id);
    if (isInside && shown?.id === "frame" && id !== "frame")
      holdFrameTool(null);
    if (id === "frame" && shown?.id !== "frame") holdCrop();
    setSetting({ _tag: "set", id: "shownGroup", value: id });
    if (place !== "edit" || workspace !== undefined) openPlace("edit");
    change({ _tag: "reveal", place: "edit", id });
  };
  const unfold = (tool: string) =>
    setSetting({
      ...{ _tag: "set", id: "openModules" },
      value: { ...openModules, [tool]: true },
    });
  /** Have a tool seen, in whatever group it is. */
  const showTool = (tool: string) => {
    const group = groupWith(groups, tool);
    if (!group) return;
    show(group.id);
    unfold(tool);
  };
  /** Give a tool a panel of its own, or move the one that it has alone. */
  const standAlone = (tool: string, spot: Spot) => {
    const now = groupWith(groups, tool);
    const isAlone = now && !isOwnGroup(now.id) && now.tools.length === 1;
    const id = isAlone ? now.id : crypto.randomUUID();
    if (!isAlone) changeGroup({ _tag: "set", id, tools: [tool] });
    unfold(tool);
    change({ _tag: "move", place: "edit", ids: [id], spot });
  };

  return {
    ...{ groups, inside, shown, show, showTool, standAlone, changeGroup },
  };
}
