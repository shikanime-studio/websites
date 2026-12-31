import type { RefObject } from "react";
import type { FileItem } from "../../lib/photos/fs";
import { useElementSize } from "@shikanime-studio/design";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect } from "react";
import { useNearby } from "./useNearby";

/** Around the photos and between them. The bar that scrolls has its own room. */
const Gap = 2;

const SmallestPhoto = 40;

interface FilmRowProps {
  readonly files: readonly FileItem[];
  readonly selectedIndex: number;
}

/** Which photos of the row are in sight, and where. The open one is kept so. */
export function useFilmRow(
  ref: RefObject<HTMLDivElement | null>,
  { files, selectedIndex }: FilmRowProps,
) {
  const { width, height } = useElementSize(ref);
  const photoSize = Math.max(SmallestPhoto, height - 2 * Gap);
  const itemSize = photoSize + Gap;
  /** As many as fit, so that a swipe to either side finds them loaded. */
  const beside = width > 0 ? Math.ceil(width / itemSize) : 5;

  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    horizontal: true,
    count: files.length,
    getScrollElement: () => ref.current,
    estimateSize: () => itemSize,
    paddingStart: Gap,
    overscan: beside,
  });
  useNearby({ files, range: virtualizer.range, beside });

  useEffect(() => {
    virtualizer.measure();
  }, [itemSize, virtualizer]);

  useEffect(() => {
    virtualizer.scrollToIndex(selectedIndex, {
      align: "center",
      behavior: "smooth",
    });
  }, [selectedIndex, virtualizer]);

  // Not the virtualizer itself, which stays the same while it scrolls.
  return {
    photoSize,
    rowSize: virtualizer.getTotalSize(),
    shown: virtualizer
      .getVirtualItems()
      .map(({ index }) => ({ index, start: Gap + index * itemSize })),
  };
}
