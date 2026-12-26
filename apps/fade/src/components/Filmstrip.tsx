import type { MouseEvent } from "react";
import type { FileItem } from "../lib/fs";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Spinner } from "@astryxdesign/core/Spinner";
import { colorVars } from "@astryxdesign/core/theme/tokens.stylex";
import { useAtomSet, useAtomSuspense, useAtomValue } from "@effect/atom-react";
import { FileIcon, mediaTypeOf } from "@shikanime-studio/preview";
import * as stylex from "@stylexjs/stylex";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Image } from "@unpic/react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Activity, Suspense, useEffect, useRef } from "react";
import { useElementSize } from "../hooks/useElementSize";
import { useGallery } from "../hooks/useGallery";
import { useIsPhone, useIsSmall } from "../hooks/useIsPhone";
import { chosenFilesAtom, pickAtom } from "../lib/copied-atoms";
import { thumbnailAtom } from "../lib/photo-atoms";
import { settingActionAtom, settingsAtom } from "../lib/settings";

const styles = stylex.create({
  // A small tab that sits across the panel's edge.
  handle: {
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    borderColor: colorVars["--color-border"],
    height: 24,
    insetBlockStart: -12,
    insetInlineStart: "50%",
    minHeight: 0,
    position: "absolute",
    transform: "translateX(-50%)",
    width: 32,
    zIndex: 5,
  },
});

/** From one photo to the next. The photo itself is 8 pixels less. */
const ItemSize = 88;
const ShortItemSize = 64;
/** Covers an 80 pixel square, on dense screens too. */
const ThumbnailLongEdge = 240;

export function Filmstrip() {
  const { files, selectedIndex } = useGallery();
  const chosen = useAtomValue(chosenFilesAtom);
  const pick = useAtomSet(pickAtom);
  const ref = useRef<HTMLDivElement>(null);
  const { width } = useElementSize(ref);
  const isPhone = useIsPhone();
  const itemSize = useIsSmall() ? ShortItemSize : ItemSize;

  const settings = useAtomValue(settingsAtom);
  const setSetting = useAtomSet(settingActionAtom);
  const isCollapsed = !isPhone && (settings.filmstripCollapsed ?? false);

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
      className={`bg-surface border-border relative border-t transition-all duration-250 ${
        isCollapsed ? "h-4" : itemSize === ItemSize ? "h-30" : "h-20"
      }`}
    >
      {/* On a phone a tool already takes its place. */}
      {!isPhone && (
        <IconButton
          xstyle={styles.handle}
          variant="secondary"
          size="sm"
          label={isCollapsed ? "Expand filmstrip" : "Collapse filmstrip"}
          onClick={() => {
            setSetting({
              _tag: "set",
              id: "filmstripCollapsed",
              value: !isCollapsed,
            });
          }}
          icon={
            isCollapsed ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )
          }
        />
      )}

      <Activity mode={isCollapsed ? "hidden" : "visible"}>
        <div
          className="scrollbar-thin h-full overflow-x-auto overflow-y-hidden"
          ref={ref}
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
      </Activity>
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
  return (
    <>
      {files.map((fileItem, index) => {
        const mode = modes.get(index) ?? "hidden";
        const start = index * itemSize;

        return (
          <Activity mode={mode} key={fileItem.handle.name}>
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
  const { handle } = fileItem;
  return (
    <button
      className={itemClass(isSelected, isChosen)}
      style={style}
      onClick={onClick}
      aria-label={`Select ${handle.name}`}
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
  const { handle } = fileItem;
  const url = useAtomSuspense(thumbnailAtom(fileItem, ThumbnailLongEdge)).value;

  return (
    <button
      className={itemClass(isSelected, isChosen)}
      style={style}
      onClick={onClick}
      aria-label={`Select ${handle.name}`}
      aria-current={isSelected ? "true" : "false"}
      aria-pressed={isChosen}
    >
      {url && fileItem?.mimeType?.startsWith("image/") ? (
        <Image
          src={url}
          alt={handle.name}
          className="h-full w-full object-cover"
          layout="constrained"
          width={80}
          height={80}
          background="auto"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <FileIcon type={mediaTypeOf(handle.name, fileItem?.mimeType)} className="h-8 w-8 opacity-50" />
        </div>
      )}
      <div
        className={`pointer-events-none absolute inset-0 ${
          isSelected
            ? ""
            : "bg-linear-to-t from-black/30 to-transparent"
        }`}
      />
    </button>
  );
}
