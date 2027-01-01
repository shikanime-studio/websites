import type { MenuAction } from "../../lib/menu";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { Clapperboard } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { tickedFilesAtom } from "../../lib/photos/chosen-atoms";
import { selectedItemAtom } from "../../lib/photos/gallery-atoms";
import { changeScenesAtom } from "../../lib/scenes/scene-atoms";

/** Has a scene start with the earliest of the photos that are chosen. */
export function useStartScene(): MenuAction {
  const t = useWords();
  const ticked = useAtomValue(tickedFilesAtom);
  const shown = useAtomValue(selectedItemAtom);
  const change = useAtomSet(changeScenesAtom);
  const files = ticked.length > 0 || !shown ? ticked : [shown];
  return {
    ...{ label: t("scene.start"), icon: Clapperboard },
    run: () => change({ _tag: "start", files }),
  };
}
