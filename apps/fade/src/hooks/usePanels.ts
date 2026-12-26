import type { Panel } from "../lib/settings";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { settingActionAtom, settingsAtom } from "../lib/settings";
import { useIsSmall, useIsWide } from "./useIsPhone";

/** Which panels are around the photo, and a way to switch them. */
export function usePanels() {
  const { panels = {} } = useAtomValue(settingsAtom);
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
  const show = (panel: Panel, isShown: boolean) =>
    setSetting({
      ...{ _tag: "set", id: "panels" },
      value: { ...panels, [panel]: isShown },
    });

  return { shown, show };
}
