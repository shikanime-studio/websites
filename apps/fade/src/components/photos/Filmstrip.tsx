import type { PickAction } from "../../lib/photos/chosen-atoms";
import type { FileItem } from "../../lib/photos/fs";
import type { Chosen } from "../../lib/ui-atoms";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Activity, Suspense, useEffect, useRef } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useHold } from "../../hooks/photos/useHold";
import { useElementSize } from "../../hooks/useElementSize";
import { useWords } from "../../i18n/messages";
import { howToPick, pickAtom } from "../../lib/photos/chosen-atoms";
import { chosenAtom, openPlaceAtom } from "../../lib/ui-atoms";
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

  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    horizontal: true,
    count: files.length,
    getScrollElement: () => ref.current,
    estimateSize: () => itemSize,
    overscan: width > 0 ? Math.ceil(width / itemSize) : 5,
  });

  useEffect(() => {
    virtualizer.measure();
  }, [itemSize, virtualizer]);

  useEffect(() => {
    virtualizer.scrollToIndex(selectedIndex, {
      align: "center",
      behavior: "smooth",
    });
  }, [selectedIndex, virtualizer]);

  const modes = new Map(
    virtualizer.getVirtualItems().map((v) => [v.index, "visible" as const]),
  );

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
          <FilmstripContent
            files={files}
            itemSize={itemSize}
            modes={modes}
            selectedIndex={selectedIndex}
            chosen={chosen}
            onPick={pick}
          />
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

interface FilmstripContentProps {
  files: ReadonlyArray<FileItem>;
  itemSize: number;
  modes: Map<number, "visible" | "hidden">;
  selectedIndex: number;
  /** Those chosen together. */
  chosen: Chosen;
  onPick: (action: PickAction) => void;
}

function FilmstripContent({
  files,
  itemSize,
  modes,
  selectedIndex,
  chosen,
  onPick,
}: FilmstripContentProps) {
  const isFar = useAtomValue(openPlaceAtom)?.vfs.abilities.isOffline === false;
  return (
    <>
      {files.map((fileItem, index) => {
        const mode = modes.get(index) ?? "hidden";
        const start = index * itemSize;
        // What is hidden loads as well, which is a download for a drive.
        if (mode === "hidden" && isFar) return null;

        return (
          <Activity mode={mode} key={fileItem.name}>
            <FilmstripItem
              fileItem={fileItem}
              isSelected={index === selectedIndex}
              isChosen={chosen.has(fileItem.name)}
              onPick={(more) => onPick({ index, more })}
              style={{
                transform: `translateX(${start.toString()}px)`,
                width: itemSize - Gap,
                height: itemSize - Gap,
              }}
            />
          </Activity>
        );
      })}
    </>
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
  `bg-card hover:border-secondary/50 absolute top-3 left-0 cursor-pointer touch-manipulation select-none overflow-hidden border-2 p-0 transition-all duration-150 hover:-translate-y-0.5 ${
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
  return (
    <button
      {...hold}
      className={itemClass(isSelected, isChosen)}
      style={style}
      onClick={(event) => onPick(howToPick(event).more)}
      aria-label={t("photos.select", { name })}
      aria-current={isSelected ? "true" : "false"}
      aria-pressed={isChosen}
    >
      <div className="flex h-full w-full items-center justify-center">
        <Spinner size="md" shade="subtle" />
      </div>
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

  return (
    <button
      {...hold}
      className={itemClass(isSelected, isChosen)}
      style={style}
      onClick={(event) => onPick(howToPick(event).more)}
      aria-label={t("photos.select", { name })}
      aria-current={isSelected ? "true" : "false"}
      aria-pressed={isChosen}
    >
      <Thumbnail fileItem={fileItem} />
      <div
        className={`pointer-events-none absolute inset-0 ${
          isSelected ? "" : "bg-linear-to-t from-black/30 to-transparent"
        }`}
      />
      <ChosenMark isSelected={isSelected} isChosen={isChosen} />
    </button>
  );
}
