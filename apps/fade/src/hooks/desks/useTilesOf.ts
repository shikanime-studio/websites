import type { Desk } from "../../lib/desks/desk";
import { useAtomValue } from "@effect/atom-react";
import { allPanelsAtom } from "../../lib/workspace/group-atoms";
import { gridOf } from "../../lib/workspace/layout-atoms";
import { usePanels } from "../workspace/usePanels";

/** Where the tiles of any workspace are, in the place that is open. */
export function useTilesOf() {
  const panels = useAtomValue(allPanelsAtom);
  const { place } = usePanels();
  return (desk: Desk) => gridOf(desk, panels, place);
}
