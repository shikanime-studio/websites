import type { MouseEvent } from "react";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useRef } from "react";
import { useShowsTools } from "../../hooks/library/useShowsTools";
import { useGallery } from "../../hooks/photos/useGallery";
import { useGoesByKeys } from "../../hooks/photos/useGoesByKeys";
import { useNearby } from "../../hooks/photos/useNearby";
import { PhotoAttribute } from "../../hooks/photos/usePhotoItems";
import { useElementSize } from "../../hooks/useElementSize";
import { useWords } from "../../i18n/messages";
import {
  howToPick,
  isChoosingAtom,
  pickAtom,
  pressInLibrary,
} from "../../lib/photos/chosen-atoms";
import { chosenAtom } from "../../lib/ui-atoms";
import { GridPhoto } from "./GridPhoto";
import { PhotoMenu } from "./PhotoMenu";

const FewestColumns = 3;

/** No photo is asked to be wider, as long as there is room for another. */
const WidestPhoto = 220;

/** In pixels, for the bar that comes up once photos are ticked. */
const EndRoom = 48;

/**
 * All photos of the folder, in rows. A press opens a photo where there is
 * something to open, and otherwise goes to it. Once one is ticked, it ticks.
 */
export function PhotoGrid({ onOpen }: { onOpen?: () => void }) {
  const t = useWords();
  const { files, selectedIndex } = useGallery();
  const chosen = useAtomValue(chosenAtom);
  const isChoosing = useAtomValue(isChoosingAtom);
  const pick = useAtomSet(pickAtom);
  const showsTools = useShowsTools();
  const goesByKeys = useGoesByKeys();
  /** Among photos to open, only who can't point at one is shown which it is. */
  const showsCurrent = !onOpen || goesByKeys || showsTools;
  const isTicking = isChoosing || chosen.size > 1;
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useElementSize(ref);
  const columns = Math.max(FewestColumns, Math.ceil(width / WidestPhoto));
  const row = Math.max(1, width / columns);
  const endRoom = onOpen ? EndRoom : 0;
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

  // The keyboard goes to photos that are out of sight.
  useEffect(() => {
    const pressed = document.activeElement?.closest(`[${PhotoAttribute}]`);
    const isUnderPointer = pressed?.querySelector("[aria-current=true]");
    if (isUnderPointer) return;
    virtualizer.scrollToIndex(Math.floor(selectedIndex / columns));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIndex]);

  const select = (index: number, event: MouseEvent) => {
    const { more } = howToPick(event);
    if (!onOpen) {
      pick({ index, more });
      return;
    }
    const press = pressInLibrary({ more, isChoosing: isTicking });
    pick({ index, more: press === "open" ? undefined : press });
    if (press === "open") onOpen();
  };

  return (
    <PhotoMenu onOpen={onOpen}>
      <div
        ref={ref}
        role="group"
        aria-label={t("photos.all")}
        onScroll={({ currentTarget: { scrollTop } }) => {
          const top = Math.round(scrollTop / row);
          // Still the one, or it would move up a little with each new size.
          if (Math.floor((topRef.current ?? -1) / columns) === top) return;
          topRef.current = top * columns;
        }}
        className="bg-body h-full min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <div
          className="relative w-full"
          style={{ height: virtualizer.getTotalSize() }}
        >
          {width > 0 &&
            virtualizer.getVirtualItems().map(({ index, start }) => (
              <div
                key={index}
                className="absolute grid w-full"
                style={{
                  gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                  top: start,
                }}
              >
                {files
                  .slice(index * columns, (index + 1) * columns)
                  .map((fileItem, i) => (
                    <GridPhoto
                      key={fileItem.name}
                      fileItem={fileItem}
                      isSelected={index * columns + i === selectedIndex}
                      isChosen={chosen.has(fileItem.name)}
                      showsCurrent={showsCurrent}
                      isAlone={!onOpen && files.length < 2}
                      onPick={(more) =>
                        pick({ index: index * columns + i, more })
                      }
                      onSelect={(event) => select(index * columns + i, event)}
                    />
                  ))}
              </div>
            ))}
        </div>
      </div>
    </PhotoMenu>
  );
}
