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
import { useIsSmall, useIsWide } from "../useIsPhone";
import { useWorkspace } from "./useWorkspace";

/** The panels of the place, where they are, and a way to change that. */
export function usePanels() {
  const all = useAtomValue(allPanelsAtom);
  const { place, middle } = useWorkspace();
  const { selectedFile } = useGallery();
  const [layouts, change] = useAtom(layoutAtom);
  const isWide = useIsWide();
  const isSmall = useIsSmall();

  const panels: readonly Panel[] = all.filter((one) => isIn(one, place));
  const panel = (id: string) => panels.find((one) => one.id === id);

  // Until one is folded by hand, the photo comes first.
  const starts: Readonly<Record<Panel["startsIn"], boolean>> = {
    any: true,
    medium: !isSmall,
    wide: isWide && !isSmall,
    asked: false,
  };
  const hasRoomFor = (startsIn: Panel["startsIn"]) => starts[startsIn];
  const isFolded = (space: Space): boolean =>
    !holdsPreview(space) &&
    (space.isFolded ??
      !space.panels.some((id) => starts[panel(id)?.startsIn ?? "wide"]));

  const grid = layouts[place] ?? previewPart;
  const isAmongAll = middle === "all";
  const seen = panels
    .filter(({ isForOne }) => !isForOne || !isAmongAll)
    .filter(({ isFor }) => isFor?.(selectedFile) ?? true);
  /** What a panel is called here, by what the middle shows. */
  const nameOf = (one: Panel): PanelName =>
    (isAmongAll ? one.nameAmongAll : undefined) ?? nameIn(one, place);
  /** What there is to see of a grid for this photo. */
  const seenIn = (of: Part) => only(of, new Set(seen.map(({ id }) => id)));
  const shown = seenIn(grid);
  const isShown = ({ id }: Panel): boolean => {
    const space = spaceOf(shown, id);
    return space !== undefined && frontOf(space) === id && !isFolded(space);
  };

  return {
    ...{ place, panels, seen, panel, grid, shown, isShown, isFolded, change },
    ...{ seenIn, hasRoomFor, nameOf },
  };
}
