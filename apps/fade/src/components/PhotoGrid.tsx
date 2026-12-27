import type { MouseEvent } from "react";
import type { FileItem } from "../lib/fs";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Suspense, useEffect, useRef } from "react";
import { useElementSize } from "../hooks/useElementSize";
import { useGallery } from "../hooks/useGallery";
import { useWords } from "../i18n/messages";
import { chosenFilesAtom, howToPick, pickAtom } from "../lib/copied-atoms";
import { Thumbnail } from "./Thumbnail";

const Columns = 3;
const Gap = 4;

/** All photos of the folder, in rows. A tap chooses the one to work on. */
export function PhotoGrid() {
  const t = useWords();
  const { files, selectedIndex } = useGallery();
  const chosen = useAtomValue(chosenFilesAtom);
  const pick = useAtomSet(pickAtom);
  const ref = useRef<HTMLDivElement>(null);
  const { width } = useElementSize(ref);
  const row = Math.max(1, (width + Gap) / Columns);

  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: Math.ceil(files.length / Columns),
    getScrollElement: () => ref.current,
    estimateSize: () => row,
    overscan: 2,
  });

  useEffect(() => {
    virtualizer.measure();
    // Only when it opens: a tap must not move what is under the finger.
    virtualizer.scrollToIndex(Math.floor(selectedIndex / Columns));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row, virtualizer]);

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
              className="absolute grid w-full grid-cols-3"
              style={{ gap: Gap, top: start }}
            >
              {files
                .slice(index * Columns, (index + 1) * Columns)
                .map((fileItem, i) => (
                  <GridPhoto
                    key={fileItem.name}
                    fileItem={fileItem}
                    isSelected={index * Columns + i === selectedIndex}
                    isChosen={chosen.includes(fileItem)}
                    onSelect={(event) =>
                      pick({ index: index * Columns + i, ...howToPick(event) })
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
  onSelect,
}: {
  fileItem: FileItem;
  isSelected: boolean;
  /** Whether it is one of those chosen together. */
  isChosen: boolean;
  onSelect: (event: MouseEvent) => void;
}) {
  const t = useWords();
  return (
    <button
      type="button"
      aria-label={t("photos.select", { name: fileItem.name })}
      aria-current={isSelected}
      aria-pressed={isChosen}
      className={`bg-card aspect-square overflow-hidden border-2 p-0 ${
        isSelected
          ? "border-accent-bg"
          : isChosen
            ? "border-border-strong"
            : "border-transparent"
      }`}
      onClick={onSelect}
    >
      <Suspense
        fallback={
          <div className="flex h-full items-center justify-center">
            <Spinner size="md" shade="subtle" />
          </div>
        }
      >
        <Thumbnail fileItem={fileItem} />
      </Suspense>
    </button>
  );
}
