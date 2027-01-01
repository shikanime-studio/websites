import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { startsAtom } from "../../lib/workspace/layout-atoms";
import { usePanels } from "../workspace/usePanels";
import { useDesks } from "./useDesks";

/** The ways to start a workspace that the window has room for. */
export function useStarts() {
  const t = useWords();
  const { place, hasRoomFor } = usePanels();
  const { start } = useDesks();
  const starts = useAtomValue(startsAtom)[place] ?? [];
  return starts
    .filter(({ startsIn }) => hasRoomFor(startsIn))
    .map((one) => ({
      ...{ id: one.id, grid: one.grid },
      name: typeof one.title === "string" ? t(one.title) : one.title.name,
      run: () => start(place, one),
    }));
}
