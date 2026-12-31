import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useRef } from "react";
import { useFilmRow } from "../../hooks/photos/useFilmRow";
import { useGallery } from "../../hooks/photos/useGallery";
import { useWords } from "../../i18n/messages";
import { hiddenCountAtom } from "../../lib/library/shown-atoms";
import { pickAtom } from "../../lib/photos/chosen-atoms";
import { chosenAtom } from "../../lib/ui-atoms";
import { FilterNotice } from "../library/FilterNotice";
import { FilmstripPhoto } from "./FilmstripPhoto";
import { PhotoMenu } from "./PhotoMenu";

/** The photos in a row, as large as its height allows. */
export function Filmstrip() {
  const t = useWords();
  const gallery = useGallery();
  const ref = useRef<HTMLDivElement>(null);
  const row = useFilmRow(ref, gallery);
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
          {gallery.files.length === 0 ? (
            <EmptyFilmstrip />
          ) : (
            <FilmRow {...row} />
          )}
        </div>
      </PhotoMenu>
    </div>
  );
}

function FilmRow({ photoSize, rowSize, shown }: ReturnType<typeof useFilmRow>) {
  const { files, selectedIndex } = useGallery();
  const chosen = useAtomValue(chosenAtom);
  const pick = useAtomSet(pickAtom);
  return (
    <div className="relative h-full w-full" style={{ width: `${rowSize}px` }}>
      {shown.map(({ index, start }) => {
        const fileItem = files[index];
        if (!fileItem) return null;
        return (
          <FilmstripPhoto
            key={fileItem.name}
            fileItem={fileItem}
            isSelected={index === selectedIndex}
            isChosen={chosen.has(fileItem.name)}
            isAlone={files.length < 2}
            onPick={(more) => pick({ index, more })}
            style={{
              transform: `translateX(${start}px)`,
              width: photoSize,
              height: photoSize,
            }}
          />
        );
      })}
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
