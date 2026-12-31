import type { CSSProperties } from "react";
import type { Box, PlacedEdge } from "../../lib/workspace/grid-boxes";
import { ResizeHandle, useResizable } from "@astryxdesign/core/Resizable";
import { useAtomSet } from "@effect/atom-react";
import { useEffect, useRef } from "react";
import { useElementSize } from "../../hooks/useElementSize";
import { usePanels } from "../../hooks/workspace/usePanels";
import { AreaAttribute } from "../../hooks/workspace/usePointerDrag";
import { useWords } from "../../i18n/messages";
import { useTitles } from "../../i18n/titles";
import { frontOf, panelsIn } from "../../lib/workspace/grid";
import {
  inPageOrder,
  LeastSize,
  placeIn,
} from "../../lib/workspace/grid-boxes";
import { nameIn, placedAtom } from "../../lib/workspace/panel-atoms";
import { DropMark } from "./DropMark";
import { FoldedPanels } from "./FoldedPanels";
import { PanelFrame } from "./PanelFrame";

/** Dragged to less than this, a panel folds. */
const FoldsBelow = 60;

/**
 * An edge between rows is taken hold of from its mark on. All that Astryx keeps
 * for it is 16 high, and would cover half of the titles of a folded space.
 */
const rowEdge: CSSProperties = { clipPath: "inset(-7px 0 -3px)" };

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
              <FoldedPanels space={space} look={look} width={box.width} />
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
  const titleOf = useTitles();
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

  const name = titleOf(nameIn(first, place).title);
  return (
    <div
      className="absolute z-10 flex"
      style={{ ...styleOf(box), ...(axis === "column" && rowEdge) }}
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
        isAlwaysVisible={false}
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
