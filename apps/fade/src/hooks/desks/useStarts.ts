import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { placesAtom } from "../../lib/plugins/plugin-atoms";
import { startsAtom } from "../../lib/workspace/layout-atoms";
import { placeAt } from "../../lib/workspace/workspaces";
import { useRoomFor } from "../workspace/useRoomFor";
import { useDesks } from "./useDesks";

/** The ways to open the same photos again that the window has room for. */
export function useStarts() {
  const t = useWords();
  const hasRoomFor = useRoomFor();
  const { start, current } = useDesks();
  const places = useAtomValue(placesAtom);
  const all = useAtomValue(startsAtom);
  if (!current) return [];
  const place = placeAt(current.at.workspace, places);
  return (all[place] ?? [])
    .filter(({ startsIn }) => hasRoomFor(startsIn))
    .map((one) => ({
      id: one.id,
      name: typeof one.title === "string" ? t(one.title) : one.title.name,
      run: () => start(place, one),
    }));
}
