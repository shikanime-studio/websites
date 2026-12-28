import type { MouseEvent } from "react";
import type { FileItem } from "../../lib/photos/fs";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioLoading } from "@shikanime-studio/design";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Suspense, useEffect, useId, useRef } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useHold } from "../../hooks/photos/useHold";
import { useNearby } from "../../hooks/photos/useNearby";
import { useElementSize } from "../../hooks/useElementSize";
import { useWords } from "../../i18n/messages";
import { howToPick, pickAtom } from "../../lib/photos/chosen-atoms";
import { chosenAtom } from "../../lib/ui-atoms";
import { FaultMarks } from "../shoot/FaultMarks";
import { ChosenMark } from "./ChosenMark";
import { Thumbnail } from "./Thumbnail";

const FewestColumns = 3;
/** No photo is asked to be wider, as long as there is room for another. */
const WidestPhoto = 220;
const Gap = 4;

/**
 * All photos of the folder, in rows. A tap chooses the one to work on, and two
 * of them open it, where there is something to open.
 */
export function PhotoGrid({ onOpen }: { onOpen?: () => void }) {
  const t = useWords();
  const { files, selectedIndex } = useGallery();
  const chosen = useAtomValue(chosenAtom);
  const pick = useAtomSet(pickAtom);
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useElementSize(ref);
  const columns = Math.max(FewestColumns, Math.ceil(width / WidestPhoto));
  const row = Math.max(1, (width + Gap) / columns);
  /** As many rows as fit, so that a swipe finds them loaded. */
  const beside = width > 0 ? Math.ceil(height / row) : 0;

  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: Math.ceil(files.length / columns),
    getScrollElement: () => ref.current,
    estimateSize: () => row,
    overscan: beside,
  });
  useNearby({
    ...{ files, each: columns, beside },
    range: width > 0 ? virtualizer.range : null,
  });

  useEffect(() => {
    virtualizer.measure();
    // Only when it opens: a tap must not move what is under the finger.
    virtualizer.scrollToIndex(Math.floor(selectedIndex / columns));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row, virtualizer]);

  // The keyboard goes to photos that are out of sight.
  useEffect(() => {
    const isUnderPointer = document.activeElement?.ariaCurrent === "true";
    if (isUnderPointer) return;
    virtualizer.scrollToIndex(Math.floor(selectedIndex / columns));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIndex]);

  return (
    <div
      ref={ref}
      role="group"
      aria-label={t("photos.all")}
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
                gap: Gap,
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
                    onOpen={onOpen}
                    onHold={() =>
                      pick({ index: index * columns + i, more: "hold" })
                    }
                    onSelect={(event) =>
                      pick({ index: index * columns + i, ...howToPick(event) })
                    }
                  />
                ))}
            </div>
          ))}
      </div>
    </div>
  );
}

function GridPhoto({
  fileItem,
  isSelected,
  isChosen,
  onOpen,
  onHold,
  onSelect,
}: {
  fileItem: FileItem;
  isSelected: boolean;
  /** Whether it is one of those chosen together. */
  isChosen: boolean;
  onOpen: (() => void) | undefined;
  onHold: () => void;
  onSelect: (event: MouseEvent) => void;
}) {
  const t = useWords();
  const hold = useHold(onHold);
  const faults = useId();
  return (
    <button
      {...hold}
      type="button"
      aria-label={t("photos.select", { name: fileItem.name })}
      aria-current={isSelected}
      aria-pressed={isChosen}
      aria-describedby={faults}
      className={`bg-card relative aspect-square touch-manipulation select-none overflow-hidden border-2 p-0 ${
        isSelected
          ? "border-accent-bg"
          : isChosen
            ? "border-border-strong"
            : "border-transparent"
      }`}
      onClick={onSelect}
      onDoubleClick={onOpen}
    >
      <Suspense fallback={<StudioLoading />}>
        <Thumbnail fileItem={fileItem} />
      </Suspense>
      <FaultMarks fileItem={fileItem} id={faults} />
      <ChosenMark isSelected={isSelected} isChosen={isChosen} />
    </button>
  );
}
