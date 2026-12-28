import type { PickAction } from "../../lib/photos/chosen-atoms";
import type { FileItem } from "../../lib/photos/fs";
import { EmptyState } from "@astryxdesign/core/EmptyState";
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

/** Around the photos, and for the bar that scrolls them. */
const Margin = 24;
const Gap = 8;
const SmallestPhoto = 40;

/** The photos in a row, as large as its height allows. */
export function Filmstrip() {
  const t = useWords();
  const { files, selectedIndex } = useGallery();
  const chosen = useAtomValue(chosenAtom);
  const pick = useAtomSet(pickAtom);
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useElementSize(ref);
  const itemSize = Math.max(SmallestPhoto, height - Margin) + Gap;

  /** As many as fit, so that a swipe to either side finds them loaded. */
  const beside = width > 0 ? Math.ceil(width / itemSize) : 5;

  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    horizontal: true,
    count: files.length,
    getScrollElement: () => ref.current,
    estimateSize: () => itemSize,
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
    <div
      aria-label={t("photos.filmstrip")}
      className="bg-surface scrollbar-thin h-full w-full min-w-0 flex-1 overflow-x-auto overflow-y-hidden"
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
            const start = index * itemSize;
            return (
              <FilmstripItem
                key={fileItem.name}
                fileItem={fileItem}
                isSelected={index === selectedIndex}
                isChosen={chosen.has(fileItem.name)}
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
  );
}

function EmptyFilmstrip() {
  const t = useWords();
  return (
    <div className="flex h-full items-center justify-center">
      <EmptyState title={t("photos.filmstripEmpty")} isCompact />
    </div>
  );
}

interface FilmstripItemProps {
  fileItem: FileItem;
  isSelected: boolean;
  isChosen: boolean;
  onPick: (more: PickAction["more"]) => void;
  style: React.CSSProperties;
}

const itemClass = (isSelected: boolean, isChosen: boolean) =>
  `bg-card hover:border-secondary/50 absolute top-3 left-0 cursor-pointer touch-manipulation select-none overflow-hidden border-2 p-0 transition hover:-translate-y-0.5 ${
    isSelected
      ? "border-accent-bg -translate-y-1"
      : isChosen
        ? "border-border-strong"
        : "border-transparent"
  }`;

function FilmstripItem(props: FilmstripItemProps) {
  return (
    <Suspense fallback={<FilmstripItemSkeleton {...props} />}>
      <FilmstripItemContent {...props} />
    </Suspense>
  );
}

function FilmstripItemSkeleton({
  fileItem,
  isSelected,
  isChosen,
  onPick,
  style,
}: FilmstripItemProps) {
  const t = useWords();
  const { name } = fileItem;
  const hold = useHold(() => onPick("hold"));
  const faults = useId();
  return (
    <button
      {...hold}
      className={itemClass(isSelected, isChosen)}
      style={style}
      onClick={(event) => onPick(howToPick(event).more)}
      aria-label={t("photos.select", { name })}
      aria-current={isSelected ? "true" : "false"}
      aria-pressed={isChosen}
      aria-describedby={faults}
    >
      <StudioLoading />
      <FaultMarks fileItem={fileItem} id={faults} />
      <ChosenMark isSelected={isSelected} isChosen={isChosen} />
    </button>
  );
}

function FilmstripItemContent({
  fileItem,
  isSelected,
  isChosen,
  onPick,
  style,
}: FilmstripItemProps) {
  const t = useWords();
  const { name } = fileItem;
  const hold = useHold(() => onPick("hold"));
  const faults = useId();

  return (
    <button
      {...hold}
      className={itemClass(isSelected, isChosen)}
      style={style}
      onClick={(event) => onPick(howToPick(event).more)}
      aria-label={t("photos.select", { name })}
      aria-current={isSelected ? "true" : "false"}
      aria-pressed={isChosen}
      aria-describedby={faults}
    >
      <Thumbnail fileItem={fileItem} />
      <div
        className={`pointer-events-none absolute inset-0 ${
          isSelected ? "" : "bg-linear-to-t from-black/30 to-transparent"
        }`}
      />
      <FaultMarks fileItem={fileItem} id={faults} />
      <ChosenMark isSelected={isSelected} isChosen={isChosen} />
    </button>
  );
}
