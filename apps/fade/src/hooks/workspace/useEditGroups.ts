import type { EditGroup } from "../../lib/workspace/workspaces";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { settingActionAtom, settingsAtom } from "../../lib/settings";
import { frameToolAtom } from "../../lib/workspace/workspace-atoms";
import { useWorkspace } from "./useWorkspace";

/** Which groups of tools are unfolded in Edit, and a way to change that. */
export function useEditGroups() {
  const { workspace } = useWorkspace();
  const { openGroups = {} } = useAtomValue(settingsAtom);
  const setSetting = useAtomSet(settingActionAtom);
  const holdFrameTool = useAtomSet(frameToolAtom);

  // Until one is folded by hand, there is color, and what the address asks for.
  const isOpen = (group: EditGroup): boolean =>
    openGroups[group] ?? (group === "color" || group === workspace);
  const setOpen = (group: EditGroup, value: boolean) => {
    // The button that ends it would be out of sight.
    if (group === "frame" && !value) holdFrameTool(null);
    setSetting({
      _tag: "set",
      id: "openGroups",
      value: { ...openGroups, [group]: value },
    });
  };

  return { isOpen, setOpen };
}
