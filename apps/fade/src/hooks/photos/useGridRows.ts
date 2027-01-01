import type { RefObject, UIEvent } from "react";
import type { FileItem } from "../../lib/photos/fs";
import { useElementSize } from "@shikanime-studio/design";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useRef } from "react";
import { useNearby } from "./useNearby";
import { PhotoAttribute } from "./usePhotoItems";

const FewestColumns = 3;

/** No photo is asked to be wider, as long as there is room for another. */
const WidestPhoto = 220;

interface GridRowsProps {
  readonly files: readonly FileItem[];
  readonly selectedIndex: number;
  /** In pixels, under the last row. */
  readonly endRoom: number;
}

/** Which rows of the grid are in sight, and where. */
export function useGridRows(
  ref: RefObject<HTMLDivElement | null>,
  { files, selectedIndex, endRoom }: GridRowsProps,
) {
  const { width, height } = useElementSize(ref);
  const columns = Math.max(FewestColumns, Math.ceil(width / WidestPhoto));
  const row = Math.max(1, width / columns);
  /** As many rows as fit, so that a swipe finds them loaded. */
  const beside = width > 0 ? Math.ceil(height / row) : 0;

  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: Math.ceil(files.length / columns),
    getScrollElement: () => ref.current,
    estimateSize: () => row,
    overscan: beside,
    ...{ paddingEnd: endRoom, scrollPaddingEnd: endRoom },
  });
  useNearby({
    ...{ files, each: columns, beside },
    range: width > 0 ? virtualizer.range : null,
  });
  const grid = { virtualizer, columns, row, selectedIndex };
  const onScroll = useKeptPlace(grid);
  useFollowsKeys(grid);

  // Not the virtualizer itself, which stays the same while it scrolls.
  return {
    ...{ columns, onScroll },
    height: virtualizer.getTotalSize(),
    rows:
      width > 0
        ? virtualizer.getVirtualItems().map(({ index, start }) => ({
            first: index * columns,
            start,
          }))
        : [],
  };
}

interface Grid {
  readonly virtualizer: Pick<
    ReturnType<typeof useVirtualizer>,
    "measure" | "scrollToIndex"
  >;
  readonly columns: number;
  /** How high one is. */
  readonly row: number;
  readonly selectedIndex: number;
}

/** What is in sight stays so when the photos get another size. */
function useKeptPlace({ virtualizer, columns, row, selectedIndex }: Grid) {
  /** The first photo in sight, once someone has scrolled. */
  const topRef = useRef<number | null>(null);
  useEffect(() => {
    virtualizer.measure();
    // The chosen photo when it opens, as a tap must not move what is under the
    // finger. When a panel takes some of its room, the photos in sight stay so.
    const top = topRef.current;
    virtualizer.scrollToIndex(
      Math.floor((top ?? selectedIndex) / columns),
      top === null ? undefined : { align: "start" },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row, virtualizer]);

  return ({ currentTarget: { scrollTop } }: UIEvent) => {
    const top = Math.round(scrollTop / row);
    // Still the one, or it would move up a little with each new size.
    if (Math.floor((topRef.current ?? -1) / columns) === top) return;
    topRef.current = top * columns;
  };
}

/** The keyboard goes to photos that are out of sight. */
function useFollowsKeys({ virtualizer, columns, selectedIndex }: Grid) {
  useEffect(() => {
    const pressed = document.activeElement?.closest(`[${PhotoAttribute}]`);
    const isUnderPointer = pressed?.querySelector("[aria-current=true]");
    if (isUnderPointer) return;
    virtualizer.scrollToIndex(Math.floor(selectedIndex / columns));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIndex]);
}
