import type { SearchEntry } from "../../lib/workspace/search-entry";
import { useWords } from "../../i18n/messages";
import { useTitles } from "../../i18n/titles";
import { toolIcon } from "../../lib/icons";
import { allToolsOf } from "../../lib/workspace/tools";
import { Workspaces } from "../../lib/workspace/workspaces";
import { useGallery } from "../photos/useGallery";
import { useWhereabouts } from "../pointing/useWhereabouts";
import { useIsPhone } from "../useIsPhone";
import { useGoToTool } from "../workspace/useGoToTool";
import { useTools } from "../workspace/useTools";

/** The tools of all workspaces. */
export function useToolEntries(): readonly SearchEntry[] {
  const t = useWords();
  const titleOf = useTitles();
  const hasPhotos = useGallery().files.length > 0;
  const isPhone = useIsPhone();
  const goTo = useGoToTool();
  const allTools = useTools();
  const where = useWhereabouts();
  if (!hasPhotos) return [];
  return Workspaces.flatMap((workspace) =>
    allToolsOf(workspace, allTools)
      .filter(({ isForPhone }) => isPhone || !isForPhone)
      .map(({ id, label }) => ({
        id: `tool:${workspace}.${id}`,
        ...{ group: t("panel.tools"), detail: t(`workspace.${workspace}`) },
        label: titleOf(label),
        icon: toolIcon(id),
        where: where.tool(workspace, id),
        run: () => goTo(workspace, { tool: id }),
      })),
  );
}
