import type { SearchEntry } from "../../lib/workspace/search-entry";
import { useAtomSet } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { WorkspaceIcons } from "../../lib/icons";
import { soughtAtom, soughtGroup } from "../../lib/workspace/sought-atoms";
import { isEditGroup, Workspaces } from "../../lib/workspace/workspaces";
import { useWhereabouts } from "../pointing/useWhereabouts";
import { useIsPhone } from "../useIsPhone";
import { useToolGroups } from "../workspace/useToolGroups";
import { useWorkspace } from "../workspace/useWorkspace";

/** The workspaces. Where there is room for panels, the others are pages. */
export function useWorkspaceEntries(): readonly SearchEntry[] {
  const t = useWords();
  const { open } = useWorkspace();
  const { show } = useToolGroups();
  const isPhone = useIsPhone();
  const seek = useAtomSet(soughtAtom);
  const where = useWhereabouts();
  const group = t("workspaces");

  return Workspaces.filter((id) => isPhone || isEditGroup(id)).map((id) => ({
    ...{ id: `workspace:${id}`, group, label: t(`workspace.${id}`) },
    icon: WorkspaceIcons[id],
    where: isEditGroup(id) ? where.panel(id) : where.place(id),
    run: () => {
      if (isPhone || !isEditGroup(id)) {
        open(id);
        return;
      }
      show(id);
      seek({ tool: soughtGroup(id) });
    },
  }));
}
