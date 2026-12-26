import type { Panel } from "../lib/settings";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { settingActionAtom, settingsAtom } from "../lib/settings";
import { useIsSmall } from "./useIsPhone";

/** Which panels are around the photo, and a way to switch them. */
export function usePanels() {
  const { panels = {} } = useAtomValue(settingsAtom);
  const setSetting = useAtomSet(settingActionAtom);
  const isWide = useMediaQuery("(min-width: 1024px)");
  const isSmall = useIsSmall();

  // Until one is switched by hand, the photo comes first.
  const shown: Readonly<Record<Panel, boolean>> = {
    versions: panels.versions ?? (isWide && !isSmall),
    steps: panels.steps ?? !isSmall,
    scopes: panels.scopes ?? !isSmall,
    photos: panels.photos ?? true,
    tools: panels.tools ?? true,
  };
  const show = (panel: Panel, isShown: boolean) =>
    setSetting({
      ...{ _tag: "set", id: "panels" },
      value: { ...panels, [panel]: isShown },
    });

  return { shown, show };
}
