import type { Part, Space } from "@shikanime-studio/design/tiles/grid";
import type { Panel, PanelName } from "../../lib/workspace/panel-atoms";
import { useAtom, useAtomValue } from "@effect/atom-react";
import {
  frontOf,
  holdsPreview,
  only,
  previewPart,
  spaceOf,
} from "@shikanime-studio/design/tiles/grid";
import { allPanelsAtom } from "../../lib/workspace/group-atoms";
import { layoutAtom } from "../../lib/workspace/layout-atoms";
import { nameIn } from "../../lib/workspace/panel-atoms";
import { isIn } from "../../lib/workspace/panels";
import { useGallery } from "../photos/useGallery";
import { useRoomFor } from "./useRoomFor";
import { useWorkspace } from "./useWorkspace";

/** The panels of the place, where they are, and a way to change that. */
export function usePanels() {
  const all = useAtomValue(allPanelsAtom);
  const { place } = useWorkspace();
  const { selectedFile } = useGallery();
  const [layouts, change] = useAtom(layoutAtom);
  const hasRoomFor = useRoomFor();

  const panels: readonly Panel[] = all.filter((one) => isIn(one, place));
  const panel = (id: string) => panels.find((one) => one.id === id);

  const isFolded = (space: Space): boolean =>
    !holdsPreview(space) &&
    (space.isFolded ??
      !space.panels.some((id) => hasRoomFor(panel(id)?.startsIn ?? "wide")));

  const grid = layouts[place] ?? previewPart;
  const hasUse = ({ isFor }: Panel): boolean => isFor?.(selectedFile) ?? true;
  /** What a panel is called here, in this place. */
  const nameOf = (one: Panel): PanelName => nameIn(one, place);
  /**
   * What there is to see of a grid. Whatever photo is open, and whether one is,
   * it stays the same: nothing around the photo may move.
   */
  const seenIn = (of: Part) => only(of, new Set(panels.map(({ id }) => id)));
  const shown = seenIn(grid);
  const isShown = ({ id }: Panel): boolean => {
    const space = spaceOf(shown, id);
    return space !== undefined && frontOf(space) === id && !isFolded(space);
  };

  return {
    ...{ place, panels, panel, grid, shown, isShown, isFolded, change },
    ...{ seenIn, hasRoomFor, nameOf, hasUse },
  };
}
