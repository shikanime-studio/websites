import type { ToolGroup } from "../../lib/workspace/tool-groups";
import { useAtomValue } from "@effect/atom-react";
import { useTitles } from "../../i18n/titles";
import { toolTitlesAtom } from "../../lib/workspace/group-atoms";
import { titleOfGroup } from "../../lib/workspace/group-titles";

/** What a group is called: its name, or that of its first tool. */
export function useGroupTitle(): (group: ToolGroup) => string {
  const titleOf = useTitles();
  const titles = useAtomValue(toolTitlesAtom);
  return (group) => titleOf(titleOfGroup(group, titles));
}
