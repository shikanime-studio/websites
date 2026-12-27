import type { Panel } from "../../lib/workspace/panel-atoms";
import type { Dock } from "../../lib/workspace/panels";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { panelsAtom } from "../../lib/plugins/plugin-atoms";
import { settingActionAtom, settingsAtom } from "../../lib/settings";
import { arrange, movePanel } from "../../lib/workspace/panels";
import { useIsSmall, useIsWide } from "../useIsPhone";

/** Which panels are around the photo and where, and ways to change that. */
export function usePanels() {
  const panels = useAtomValue(panelsAtom);
  const { panels: switched = {}, arrangement: stored } =
    useAtomValue(settingsAtom);
  const setSetting = useAtomSet(settingActionAtom);
  const isWide = useIsWide();
  const isSmall = useIsSmall();

  // Until one is switched by hand, the photo comes first.
  const starts: Readonly<Record<Panel["startsIn"], boolean>> = {
    any: true,
    medium: !isSmall,
    wide: isWide && !isSmall,
  };
  const isShown = ({ id, startsIn }: Panel): boolean =>
    switched[id] ?? starts[startsIn];
  const show = (ids: readonly string[], value: boolean) => {
    const changes = Object.fromEntries(ids.map((id) => [id, value]));
    setSetting({
      _tag: "set",
      id: "panels",
      value: { ...switched, ...changes },
    });
  };

  const arrangement = arrange(panels, stored);
  /** Those of a dock from top to bottom, without what is not there now. */
  const panelsIn = (dock: Dock): readonly Panel[] =>
    arrangement[dock].flatMap(
      (id) => panels.find((panel) => panel.id === id) ?? [],
    );
  const move = (panel: Panel, dock: Dock, before?: string) => {
    const value = movePanel(arrangement, panel, dock, before);
    setSetting({ _tag: "set", id: "arrangement", value });
  };

  return { panels, isShown, show, arrangement, panelsIn, move };
}
