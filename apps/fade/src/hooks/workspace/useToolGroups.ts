import type { Spot } from "@shikanime-studio/design/tiles/grid";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { spaceOf } from "@shikanime-studio/design/tiles/grid";
import { settingActionAtom, settingsAtom } from "../../lib/settings";
import { toolGroupsAtom } from "../../lib/workspace/group-atoms";
import { frameToolOf, holdForAtom } from "../../lib/workspace/group-frame-tool";
import { toolOfModule } from "../../lib/workspace/joined-tools";
import {
  groupWith,
  isOwnGroup,
  shownOf,
} from "../../lib/workspace/tool-groups";
import { isEditGroup } from "../../lib/workspace/workspaces";
import { usePanels } from "./usePanels";
import { useWorkspace } from "./useWorkspace";

/** The groups of tools in Edit, which one the tools show, and what changes it. */
export function useToolGroups() {
  const { workspace, place, openPlace } = useWorkspace();
  const { grid, change } = usePanels();
  const { shownGroup, openModules } = useAtomValue(settingsAtom);
  const setSetting = useAtomSet(settingActionAtom);
  const hold = useAtomSet(holdForAtom);
  const [groups, changeGroup] = useAtom(toolGroupsAtom);

  /** Those that are no panel of their own. */
  const inside = groups.filter(({ id }) => !spaceOf(grid, id));
  // The address may ask for one. Without that, it is the last that was shown.
  const wanted = isEditGroup(workspace) ? workspace : (shownGroup ?? "color");
  const shown = shownOf(inside, wanted);

  /** Have a group seen, in the tools or in its own panel. */
  const show = (id: string) => {
    // One beside the tools leaves what these have in hand, and so does the one
    // that is there already, unless it works with something of its own.
    const isNext = id !== shown?.id && inside.some((group) => group.id === id);
    if (isNext || frameToolOf(id) !== null) hold(id);
    setSetting({ _tag: "set", id: "shownGroup", value: id });
    if (place !== "edit" || workspace !== undefined) openPlace("edit");
    change({ _tag: "reveal", place: "edit", id });
  };
  /** Open a tool under its name, and in it the module that was meant. */
  const unfold = (tool: string) =>
    setSetting({
      ...{ _tag: "set", id: "openModules" },
      value: { ...openModules, [toolOfModule(tool)]: true, [tool]: true },
    });
  /** Have a tool seen, in whatever group it is. */
  const showTool = (tool: string) => {
    const group = groupWith(groups, toolOfModule(tool));
    if (!group) return;
    show(group.id);
    // The others of its group work with something else, or with nothing.
    if (group.id === "retouch") hold(tool);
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
    ...{
      groups,
      inside,
      shown,
      show,
      unfold,
      showTool,
      standAlone,
      changeGroup,
    },
  };
}
