import type { CSSProperties } from "react";
import type { Axis } from "../../tiles/grid";
import type { PlacedEdge } from "../../tiles/grid-boxes";
import { ResizeHandle, useResizable } from "@astryxdesign/core/Resizable";
import { useEffect, useRef } from "react";
import { useStudioWords } from "../../i18n/words";
import { LeastSize } from "../../tiles/grid-boxes";
import { useTiles } from "../../tiles/tiles-context";

/** Dragged to less than this, a tile folds. */
const FoldsBelow = 60;

/** Less in a small window, where all give way. Raised to the least, it would
 * ask for what there is no room for, again and again. */
const leastOf = ({ axis, size, isFolded }: PlacedEdge): number =>
  isFolded ? LeastSize[axis] : Math.min(LeastSize[axis], size);

/** Resizes the part next to an edge, or folds it all the way. */
function useEdge(edge: PlacedEdge) {
  const { placed, change } = useTiles();
  const { axis, ids, isFolded, size: wanted } = edge;
  /** Its size before a drag that is not over yet. */
  const beforeRef = useRef<number | null>(null);
  const seen = placed.spaces.flatMap(({ space }) => space.panels);
  const resizeTo = (size: number) =>
    change({ _tag: "resize", ids, axis, size, seen });
  const region = useResizable({
    defaultSize: wanted,
    minSizePx: leastOf(edge),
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
      change({ _tag: "fold", ids, isFolded: next });
    },
  });
  const { size: known, resize, props } = region;
  // It may have another size by now, as after it was unfolded with a button.
  useEffect(() => {
    if (!isFolded && Math.abs(known - wanted) >= 1) resize(wanted);
  }, [isFolded, known, resize, wanted]);

  const press = () => {
    beforeRef.current = isFolded ? null : wanted;
  };
  const lift = () => {
    beforeRef.current = null;
  };
  return { resizable: props, press, lift };
}

const handles = {
  row: { direction: "horizontal", word: "tileWidth", pillPlacement: "end" },
  // Clear of the title below it, and of the buttons at the end of one.
  column: { direction: "vertical", word: "tileHeight", pillPlacement: "start" },
} as const satisfies Record<Axis, object>;

/** The line next to a part, which resizes it, or folds it all the way. */
export function TileEdge({ edge }: { edge: PlacedEdge }) {
  const words = useStudioWords();
  const { panel } = useTiles();
  const { resizable, press, lift } = useEdge(edge);
  const { axis, box, ids, isReversed } = edge;
  const first = panel(ids[0] ?? "");
  if (!first) return null;
  const { left, top, width, height } = box;
  const { word, ...handle } = handles[axis];
  const style: CSSProperties = { left, top, width, height };
  return (
    <div
      className="studio-tiles__edge"
      data-axis={axis}
      style={style}
      onPointerDownCapture={press}
      onPointerUp={lift}
    >
      <ResizeHandle
        {...handle}
        hasDivider
        isAlwaysVisible={false}
        isReversed={isReversed}
        label={words[word].replace("{panel}", () => first.name)}
        resizable={resizable}
      />
    </div>
  );
}
