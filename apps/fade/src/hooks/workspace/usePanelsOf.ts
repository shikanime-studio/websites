import type { Space } from "../../lib/workspace/grid";
import type { Panel } from "../../lib/workspace/panel-atoms";
import { usePanels } from "./usePanels";

/** The panels of a space that there are. */
export function usePanelsOf(space: Space): readonly Panel[] {
  const { panel } = usePanels();
  return space.panels.flatMap((id) => panel(id) ?? []);
}
