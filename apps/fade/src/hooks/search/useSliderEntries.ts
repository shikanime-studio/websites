import type { RenderPlugin } from "@shikanime-studio/images";
import type { SearchEntry } from "../../lib/workspace/search-entry";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { crop, paramValues, slidersOf } from "@shikanime-studio/images";
import { useAmount } from "../../i18n/amounts";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { isUsable } from "../../lib/edits/grading-points";
import { toolIcon } from "../../lib/icons";
import { pluginsAtom } from "../../lib/plugins/plugin-atoms";
import {
  modulesOf,
  workspaceOf,
  Workspaces,
} from "../../lib/workspace/workspaces";
import { useGallery } from "../photos/useGallery";
import { useWhereabouts } from "../pointing/useWhereabouts";
import { useGoToTool } from "../workspace/useGoToTool";

/** Goes to a slider, and sets it if a value was asked for with it. */
function useSetSlider() {
  const goTo = useGoToTool();
  const dispatch = useAtomSet(editActionAtom);
  return (plugin: RenderPlugin, param: string, value: number | undefined) => {
    goTo(workspaceOf(plugin), { tool: plugin.id, param });
    if (value === undefined) return;
    if (plugin.id === crop.id) {
      dispatch({ _tag: "crop", patch: { angle: value } });
      return;
    }
    dispatch({ _tag: "adjust", module: plugin.id, param, value });
  };
}

/**
 * The sides of a crop are dragged, and turns have buttons. Wheels that people
 * add are theirs to find.
 */
const searchedIn = (plugin: RenderPlugin) =>
  slidersOf(plugin).filter(([param]) =>
    plugin.id === crop.id
      ? param === "angle"
      : isUsable(plugin, param, paramValues(plugin, {})),
  );

/** Every slider of the tools. */
export function useSliderEntries(): readonly SearchEntry[] {
  const t = useWords();
  const modules = useModuleWords();
  const amount = useAmount();
  const hasPhotos = useGallery().files.length > 0;
  const plugins = useAtomValue(pluginsAtom);
  const where = useWhereabouts();
  const setSlider = useSetSlider();
  if (!hasPhotos) return [];

  const detailOf = (plugin: RenderPlugin, group: string | undefined) => {
    const module = modules.label(plugin);
    if (!group) return module;
    return t("search.inGroup", { module, group: modules.group(group) });
  };
  const labelIn = (label: string) => (value: number) =>
    t("search.setTo", { label, amount: amount(value) });
  return Workspaces.flatMap((workspace) =>
    modulesOf(workspace, plugins),
  ).flatMap((plugin) =>
    searchedIn(plugin).map(([param, { group, min, max }]) => ({
      id: `slider:${plugin.id}.${param}`,
      ...{ group: t("search.sliders"), label: modules.param(plugin, param) },
      range: { min, max, labelAt: labelIn(modules.param(plugin, param)) },
      icon: toolIcon(plugin.id),
      detail: detailOf(plugin, group),
      isSearchedOnly: true,
      where: where.tool(workspaceOf(plugin), plugin.id, param),
      run: (value?: number) => setSlider(plugin, param, value),
    })),
  );
}
