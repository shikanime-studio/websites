import { useAtom, useAtomValue } from "@effect/atom-react";
import { useEffect, useEffectEvent } from "react";
import { addAskedStepAtom } from "../../lib/plugins/new-step";
import { pluginsAtom } from "../../lib/plugins/plugin-atoms";
import { workspaceOf } from "../../lib/workspace/workspaces";
import { useGoToTool } from "./useGoToTool";

/** Adds the step that someone asked for on another page, with its sliders. */
export function useAskedStep() {
  const [asked, add] = useAtom(addAskedStepAtom);
  const plugins = useAtomValue(pluginsAtom);
  const goTo = useGoToTool();
  const run = useEffectEvent(() => {
    if (!asked) return;
    add();
    if (asked._tag === "preset") return;
    const plugin = plugins.find(({ id }) => id === asked.id);
    const [param] = Object.keys(asked.values);
    if (plugin && param !== undefined)
      goTo(workspaceOf(plugin), { tool: plugin.id, param });
  });
  useEffect(() => run(), [asked]);
}
