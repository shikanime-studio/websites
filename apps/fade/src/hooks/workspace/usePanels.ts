import type { Arrangement, Dock, Panel } from "../../lib/workspace/panels";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { settingActionAtom, settingsAtom } from "../../lib/settings";
import { arrange, movePanel } from "../../lib/workspace/panels";
import { useIsSmall, useIsWide } from "../useIsPhone";

/** Which panels are around the photo and where, and ways to change that. */
export function usePanels() {
  const { panels = {}, arrangement: stored } = useAtomValue(settingsAtom);
  const setSetting = useAtomSet(settingActionAtom);
  const isWide = useIsWide();
  const isSmall = useIsSmall();

  // Until one is switched by hand, the photo comes first.
  const shown: Readonly<Record<Panel, boolean>> = {
    versions: panels.versions ?? (isWide && !isSmall),
    steps: panels.steps ?? !isSmall,
    scopes: panels.scopes ?? !isSmall,
    photos: panels.photos ?? !isSmall,
    tools: panels.tools ?? true,
  };
  const show = (changed: readonly Panel[], isShown: boolean) => {
    const changes = changed.map((panel) => [panel, isShown] as const);
    const value = { ...panels, ...Object.fromEntries(changes) };
    setSetting({ _tag: "set", id: "panels", value });
  };

  const arrangement: Arrangement = arrange(stored);
  const move = (panel: Panel, dock: Dock, before?: Panel) => {
    const value = movePanel(arrangement, panel, dock, before);
    setSetting({ _tag: "set", id: "arrangement", value });
  };

  return { shown, show, arrangement, move };
}
