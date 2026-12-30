import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useRef } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useNearby } from "../../hooks/photos/useNearby";
import { useElementSize } from "../../hooks/useElementSize";
import { useWords } from "../../i18n/messages";
import { hiddenCountAtom } from "../../lib/library/shown-atoms";
import { pickAtom } from "../../lib/photos/chosen-atoms";
import { chosenAtom } from "../../lib/ui-atoms";
import { FilterNotice } from "../library/FilterNotice";
import { FilmstripPhoto } from "./FilmstripPhoto";
import { PhotoMenu } from "./PhotoMenu";

/** Around the photos and between them. The bar that scrolls has its own room. */
const Gap = 2;

const SmallestPhoto = 40;

/** The photos in a row, as large as its height allows. */
export function Filmstrip() {
  const t = useWords();
  const { files, selectedIndex } = useGallery();
  const chosen = useAtomValue(chosenAtom);
  const pick = useAtomSet(pickAtom);
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useElementSize(ref);
  const itemSize = Math.max(SmallestPhoto, height - 2 * Gap) + Gap;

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

  return (
    <div className="flex h-full w-full min-w-0 flex-1">
      <FilterNotice />
      <PhotoMenu>
        <div
          aria-label={t("photos.filmstrip")}
          className="bg-surface scrollbar-thin h-full min-w-0 flex-1 overflow-x-auto overflow-y-hidden"
          ref={ref}
          role="group"
        >
          {files.length === 0 ? (
            <EmptyFilmstrip />
          ) : (
            <div
              className="relative h-full w-full"
              style={{
                width: `${virtualizer.getTotalSize().toString()}px`,
              }}
            >
              {virtualizer.getVirtualItems().map(({ index }) => {
                const fileItem = files[index];
                if (!fileItem) return null;
                const start = Gap + index * itemSize;
                return (
                  <FilmstripPhoto
                    key={fileItem.name}
                    fileItem={fileItem}
                    isSelected={index === selectedIndex}
                    isChosen={chosen.has(fileItem.name)}
                    isAlone={files.length < 2}
                    onPick={(more) => pick({ index, more })}
                    style={{
                      transform: `translateX(${start.toString()}px)`,
                      width: itemSize - Gap,
                      height: itemSize - Gap,
                    }}
                  />
                );
              })}
            </div>
          )}
        </div>
      </PhotoMenu>
    </div>
  );
}

function EmptyFilmstrip() {
  const t = useWords();
  const isFiltered = useAtomValue(hiddenCountAtom) > 0;
  return (
    <div className="flex h-full items-center justify-center">
      <EmptyState
        title={t(isFiltered ? "filter.noneShown" : "photos.filmstripEmpty")}
        isCompact
      />
    </div>
  );
}
