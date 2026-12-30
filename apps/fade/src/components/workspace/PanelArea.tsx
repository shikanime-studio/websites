import type { CSSProperties } from "react";
import type { Box, PlacedEdge } from "../../lib/workspace/grid-boxes";
import { ResizeHandle, useResizable } from "@astryxdesign/core/Resizable";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useEffect, useRef } from "react";
import { useElementSize } from "../../hooks/useElementSize";
import { AreaAttribute } from "../../hooks/workspace/usePanelDrag";
import { usePanels } from "../../hooks/workspace/usePanels";
import { useWords } from "../../i18n/messages";
import { frontOf, panelsIn } from "../../lib/workspace/grid";
import {
  inPageOrder,
  LeastSize,
  placeIn,
} from "../../lib/workspace/grid-boxes";
import {
  heldPanelsAtom,
  nameIn,
  placedAtom,
} from "../../lib/workspace/panel-atoms";
import { FoldedPanels } from "./FoldedPanels";
import { PanelFrame } from "./PanelFrame";

/** Dragged to less than this, a panel folds. */
const FoldsBelow = 60;

const styleOf = ({ left, top, width, height }: Box): CSSProperties => ({
  ...{ left, top, width, height },
});

/**
 * The preview, and the panels around it. All of them are next to each other in
 * the page, wherever they are on screen, so that none starts again when it or
 * another one moves.
 */
export function PanelArea() {
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useElementSize(ref);
  const { panel, shown, isFolded } = usePanels();
  const showPlaced = useAtomSet(placedAtom);
  const placed = placeIn(
    shown,
    { left: 0, top: 0, width, height },
    { panel, isFolded },
  );
  useEffect(() => showPlaced(placed), [showPlaced, placed]);
  useEffect(() => () => showPlaced(null), [showPlaced]);

  return (
    <div
      ref={ref}
      {...{ [AreaAttribute]: "" }}
      className="relative min-h-0 flex-1 overflow-hidden"
    >
      {width > 0 &&
        inPageOrder(placed.spaces).map(({ space, box, look }) => (
          <div
            key={frontOf(space)}
            className="bg-surface absolute overflow-hidden"
            style={styleOf(box)}
          >
            {look === "open" ? (
              <PanelFrame space={space} box={box} />
            ) : (
              <FoldedPanels space={space} look={look} />
            )}
          </div>
        ))}
      {width > 0 &&
        placed.edges.map((edge) => (
          <Edge
            key={`${edge.axis}:${edge.ids.join()}`}
            edge={edge}
            seen={panelsIn(shown)}
          />
        ))}
      <DropMark />
    </div>
  );
}

/** The line next to a part, which resizes it, or folds it all the way. */
function Edge({ edge, seen }: { edge: PlacedEdge; seen: readonly string[] }) {
  const t = useWords();
  const { place, panel, change } = usePanels();
  const { axis, box, ids, isReversed, isFolded, size: wanted } = edge;
  const first = panel(ids[0] ?? "");
  /** Its size before a drag that is not over yet. */
  const beforeRef = useRef<number | null>(null);
  const resizeTo = (next: number) =>
    change({ _tag: "resize", place, ids, axis, size: next, seen });
  const region = useResizable({
    defaultSize: wanted,
    // Less in a small window, where all give way. Raised to the least, it would
    // ask for what there is no room for, again and again.
    minSizePx: isFolded ? LeastSize[axis] : Math.min(LeastSize[axis], wanted),
    collapsible: true,
    collapsedSize: FoldsBelow,
    isCollapsed: isFolded,
    onSizeChange: (next) => {
      // It is told of a fold as a size of none.
      if (next > 0 && next !== wanted) resizeTo(next);
    },
    onCollapseChange: (next) => {
      // To fold it, a drag makes it small first, which is not how it was.
      if (next && beforeRef.current !== null) resizeTo(beforeRef.current);
      change({ _tag: "fold", place, ids, isFolded: next });
    },
  });
  const { size: known, resize } = region;
  // It may have another size by now, as after it was unfolded with a button.
  useEffect(() => {
    if (!isFolded && Math.abs(known - wanted) >= 1) resize(wanted);
  }, [isFolded, known, resize, wanted]);
  if (!first) return null;

  const name = t(nameIn(first, place).title);
  return (
    <div
      className="absolute z-10 flex"
      style={styleOf(box)}
      onPointerDownCapture={() => {
        beforeRef.current = isFolded ? null : wanted;
      }}
      onPointerUp={() => {
        beforeRef.current = null;
      }}
    >
      <ResizeHandle
        direction={axis === "row" ? "horizontal" : "vertical"}
        hasDivider
        isAlwaysVisible={isFolded}
        isReversed={isReversed}
        label={t(axis === "row" ? "panel.width" : "panel.height", {
          panel: name,
        })}
        // Clear of the title below it, and of the buttons at the end of one.
        pillPlacement={axis === "row" ? "end" : "start"}
        resizable={region.props}
      />
    </div>
  );
}

/** Where held panels go when they are let go. */
function DropMark() {
  const to = useAtomValue(heldPanelsAtom)?.to;
  if (!to) return null;
  return (
    <div
      className="border-accent-bg bg-accent-bg/10 pointer-events-none absolute z-20 border-2 border-dashed"
      style={styleOf(to.mark)}
    />
  );
}
