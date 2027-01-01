import type { RefObject, UIEvent } from "react";
import type { FileItem } from "../../lib/photos/fs";
import type { GridRow } from "../../lib/scenes/grid-rows";
import type { Section } from "../../lib/scenes/scenes";
import { useElementSize } from "@shikanime-studio/design";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useMemo, useRef } from "react";
import { firstOf, gridRowsOf, rowOfPhoto } from "../../lib/scenes/grid-rows";
import { useNearby } from "./useNearby";
import { PhotoAttribute } from "./usePhotoItems";

const FewestColumns = 3;

/** No photo is asked to be wider, as long as there is room for another. */
const WidestPhoto = 220;

/** In pixels, for what a scene is called. A finger needs as much. */
export const SceneHeight = 44;

interface GridRowsProps {
  readonly files: readonly FileItem[];
  readonly selectedIndex: number;
  /** The scenes to put over their photos, if any. */
  readonly sections: readonly Section[];
  /** In pixels, under the last row. */
  readonly endRoom: number;
}

/** Which rows of the grid are in sight, and where. */
export function useGridRows(
  ref: RefObject<HTMLDivElement | null>,
  { files, selectedIndex, sections, endRoom }: GridRowsProps,
) {
  const { width, height } = useElementSize(ref);
  const columns = Math.max(FewestColumns, Math.ceil(width / WidestPhoto));
  const row = Math.max(1, width / columns);
  /** As many rows as fit, so that a swipe finds them loaded. */
  const beside = width > 0 ? Math.ceil(height / row) : 0;
  const rows = useMemo(
    () => gridRowsOf(files.length, columns, sections),
    [files.length, columns, sections],
  );

  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => ref.current,
    estimateSize: (index) =>
      rows[index]?._tag === "scene" ? SceneHeight : row,
    overscan: beside,
    ...{ paddingEnd: endRoom, scrollPaddingEnd: endRoom },
  });
  useNearby({
    ...{ files, beside: beside * columns },
    range: width > 0 ? photosIn(rows, virtualizer.range) : null,
  });
  const grid = { virtualizer, rows, row, selectedIndex };
  const onScroll = useKeptPlace(grid);
  useFollowsKeys(grid);

  // Not the virtualizer itself, which stays the same while it scrolls.
  return {
    ...{ columns, onScroll },
    height: virtualizer.getTotalSize(),
    rows:
      width > 0
        ? virtualizer.getVirtualItems().flatMap(({ index, start }) => {
            const shown = rows[index];
            return shown ? [{ row: shown, start }] : [];
          })
        : [],
  };
}

interface Range {
  readonly startIndex: number;
  readonly endIndex: number;
}

/** The first and the last photo of some rows. */
function photosIn(rows: readonly GridRow[], range: Range | null): Range | null {
  const [start, end] = [
    rows[range?.startIndex ?? 0],
    rows[range?.endIndex ?? 0],
  ];
  if (!range || !start || !end) return null;
  const count = end._tag === "photos" ? end.count : 1;
  return { startIndex: firstOf(start), endIndex: firstOf(end) + count - 1 };
}

interface Grid {
  readonly virtualizer: Pick<
    ReturnType<typeof useVirtualizer>,
    "getVirtualItemForOffset" | "measure" | "scrollToIndex"
  >;
  readonly rows: readonly GridRow[];
  /** How high one of photos is. */
  readonly row: number;
  readonly selectedIndex: number;
}

/** What is in sight stays so when the photos get another size. */
function useKeptPlace({ virtualizer, rows, row, selectedIndex }: Grid) {
  /** The first photo in sight, once someone has scrolled. */
  const topRef = useRef<number | null>(null);
  const hasScenes = rows[0]?._tag === "scene";
  useEffect(() => virtualizer.measure(), [rows, virtualizer]);
  useEffect(() => {
    virtualizer.measure();
    // The chosen photo when it opens, as a tap must not move what is under the
    // finger. When a panel takes some of its room, the photos in sight stay so.
    const top = topRef.current;
    virtualizer.scrollToIndex(
      rowOfPhoto(rows, top ?? selectedIndex),
      top === null ? undefined : { align: "start" },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row, hasScenes, virtualizer]);

  return ({ currentTarget: { scrollTop } }: UIEvent) => {
    const at = virtualizer.getVirtualItemForOffset(scrollTop + row / 2)?.index;
    const top = rows[at ?? 0];
    if (!top) return;
    // Still the one, or it would move up a little with each new size.
    const kept = topRef.current;
    if (kept !== null && rows[rowOfPhoto(rows, kept)] === top) return;
    topRef.current = firstOf(top);
  };
}

/** The keyboard goes to photos that are out of sight. */
function useFollowsKeys({ virtualizer, rows, selectedIndex }: Grid) {
  useEffect(() => {
    const pressed = document.activeElement?.closest(`[${PhotoAttribute}]`);
    const isUnderPointer = pressed?.querySelector("[aria-current=true]");
    if (isUnderPointer) return;
    virtualizer.scrollToIndex(rowOfPhoto(rows, selectedIndex));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIndex]);
}
