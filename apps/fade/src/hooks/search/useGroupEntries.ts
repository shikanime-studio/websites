import type { SearchEntry } from "../../lib/workspace/search-entry";
import { useAtomSet } from "@effect/atom-react";
import { Plus } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { useTitles } from "../../i18n/titles";
import { groupIcon, toolIcon } from "../../lib/icons";
import { askedGroupAtom } from "../../lib/workspace/group-atoms";
import { soughtAtom, soughtGroup } from "../../lib/workspace/sought-atoms";
import { canChange } from "../../lib/workspace/tool-groups";
import { isEditGroup } from "../../lib/workspace/workspaces";
import { useGallery } from "../photos/useGallery";
import { useWhereabouts } from "../pointing/useWhereabouts";
import { useIsPhone } from "../useIsPhone";
import { useGroupTitle } from "../workspace/useGroupTitle";
import { usePanels } from "../workspace/usePanels";
import { NewGroup } from "../workspace/useToolDrag";
import { useToolGroups } from "../workspace/useToolGroups";
import { useTools } from "../workspace/useTools";

/** Where a tool or a panel goes that is pulled out of the tools. */
const spot = { _tag: "beside", panel: "tools", side: "bottom" } as const;

/** What a drag does with a mouse: pulling a group out, or a tool of one. */
function usePullEntries(): readonly SearchEntry[] {
  const t = useWords();
  const titleOf = useTitles();
  const groupTitle = useGroupTitle();
  const { groups, inside, standAlone } = useToolGroups();
  const { change } = usePanels();
  const tools = useTools();
  const where = useWhereabouts();
  const group = t("groups");
  return [
    ...inside.map((one) => ({
      ...{ id: `out:${one.id}`, group, icon: groupIcon(one) },
      label: t("panel.pullOut", { panel: groupTitle(one) }),
      isSearchedOnly: true,
      where: where.panel(one.id),
      run: () => change({ _tag: "move", place: "edit", ids: [one.id], spot }),
    })),
    ...groups
      .filter(({ id, tools: held }) => canChange(id) && held.length > 1)
      .flatMap(({ tools: held }) => tools.filter(({ id }) => held.includes(id)))
      .map(({ id, label }) => ({
        ...{ id: `alone:${id}`, group, icon: toolIcon(id) },
        label: t("panel.pullOut", { panel: titleOf(label) }),
        isSearchedOnly: true,
        where: where.tool("color", id),
        run: () => standAlone(id, spot),
      })),
  ];
}

/** The groups that people made, and what makes more of them. A phone has none. */
export function useGroupEntries(): readonly SearchEntry[] {
  const t = useWords();
  const groupTitle = useGroupTitle();
  const { groups, show } = useToolGroups();
  const ask = useAtomSet(askedGroupAtom);
  const seek = useAtomSet(soughtAtom);
  const hasPhotos = useGallery().files.length > 0;
  const where = useWhereabouts();
  const pulls = usePullEntries();
  if (useIsPhone() || !hasPhotos) return [];
  const group = t("groups");
  return [
    ...groups
      .filter(({ id }) => !isEditGroup(id))
      .map((own) => ({
        ...{ id: `group:${own.id}`, group, label: groupTitle(own) },
        icon: groupIcon(own),
        where: where.panel(own.id),
        run: () => {
          show(own.id);
          seek({ tool: soughtGroup(own.id) });
        },
      })),
    {
      ...{ id: "groups:new", group, label: t("groups.new"), icon: Plus },
      where: where.panel(NewGroup),
      run: () => ask({ isNew: true, tools: [] }),
    },
    ...pulls,
  ];
}
