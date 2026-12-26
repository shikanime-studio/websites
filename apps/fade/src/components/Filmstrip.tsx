import type { MouseEvent } from "react";
import type { FileItem } from "../lib/fs";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Activity, Suspense, useEffect, useRef } from "react";
import { useElementSize } from "../hooks/useElementSize";
import { useGallery } from "../hooks/useGallery";
import { useIsSmall } from "../hooks/useIsPhone";
import { chosenFilesAtom, pickAtom } from "../lib/copied-atoms";
import { openPlaceAtom } from "../lib/ui-atoms";
import { Thumbnail } from "./Thumbnail";

/** From one photo to the next. The photo itself is 8 pixels less. */
const ItemSize = 88;
const ShortItemSize = 64;

export function Filmstrip() {
  const { files, selectedIndex } = useGallery();
  const chosen = useAtomValue(chosenFilesAtom);
  const pick = useAtomSet(pickAtom);
  const ref = useRef<HTMLDivElement>(null);
  const { width } = useElementSize(ref);
  const itemSize = useIsSmall() ? ShortItemSize : ItemSize;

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
      aria-label="Filmstrip"
      className={`bg-surface scrollbar-thin min-w-0 flex-1 overflow-x-auto overflow-y-hidden ${
        itemSize === ItemSize ? "h-30" : "h-20"
      }`}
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
            onPick={(index, event) => {
              const isOne = event.ctrlKey || event.metaKey;
              const more = event.shiftKey ? "all" : isOne ? "one" : undefined;
              pick({ index, more });
            }}
          />
        </div>
      )}
    </div>
  );
}

function EmptyFilmstrip() {
  return (
    <div className="flex h-full items-center justify-center">
      <EmptyState title="Your files will appear here" isCompact />
    </div>
  );
}

interface FilmstripContentProps {
  files: ReadonlyArray<FileItem>;
  itemSize: number;
  modes: Map<number, "visible" | "hidden">;
  selectedIndex: number;
  /** Those chosen together. */
  chosen: readonly FileItem[];
  onPick: (index: number, event: MouseEvent) => void;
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
              isChosen={chosen.includes(fileItem)}
              onClick={(event) => {
                onPick(index, event);
              }}
              style={{
                transform: `translateX(${start.toString()}px)`,
                width: itemSize - 8,
                height: itemSize - 8,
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
  onClick: (event: MouseEvent) => void;
  style: React.CSSProperties;
}

const itemClass = (isSelected: boolean, isChosen: boolean) =>
  `bg-card hover:border-secondary/50 absolute top-3 left-0 cursor-pointer overflow-hidden border-2 p-0 transition-all duration-150 hover:-translate-y-0.5 ${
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
  onClick,
  style,
}: FilmstripItemProps) {
  const { name } = fileItem;
  return (
    <button
      className={itemClass(isSelected, isChosen)}
      style={style}
      onClick={onClick}
      aria-label={`Select ${name}`}
      aria-current={isSelected ? "true" : "false"}
      aria-pressed={isChosen}
    >
      <div className="flex h-full w-full items-center justify-center">
        <Spinner size="md" shade="subtle" />
      </div>
    </button>
  );
}

function FilmstripItemContent({
  fileItem,
  isSelected,
  isChosen,
  onClick,
  style,
}: FilmstripItemProps) {
  const { name } = fileItem;

  return (
    <button
      className={itemClass(isSelected, isChosen)}
      style={style}
      onClick={onClick}
      aria-label={`Select ${name}`}
      aria-current={isSelected ? "true" : "false"}
      aria-pressed={isChosen}
    >
      <Thumbnail fileItem={fileItem} />
      <div
        className={`pointer-events-none absolute inset-0 ${
          isSelected ? "" : "bg-linear-to-t from-black/30 to-transparent"
        }`}
      />
    </button>
  );
}
