import type { MouseEvent } from "react";
import type { Section } from "../../lib/scenes/scenes";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useRef } from "react";
import { useShowsTools } from "../../hooks/library/useShowsTools";
import { useGallery } from "../../hooks/photos/useGallery";
import { useGoesByKeys } from "../../hooks/photos/useGoesByKeys";
import { SceneHeight, useGridRows } from "../../hooks/photos/useGridRows";
import { useSections } from "../../hooks/scenes/useSections";
import { useWords } from "../../i18n/messages";
import {
  howToPick,
  howToVisit,
  isChoosingAtom,
  pickAtom,
  pressInLibrary,
} from "../../lib/photos/chosen-atoms";
import { chosenAtom } from "../../lib/ui-atoms";
import { SceneHeading } from "../scenes/SceneHeading";
import { GridPhoto } from "./GridPhoto";
import { PhotoMenu } from "./PhotoMenu";

/** In pixels, for the bar that comes up once photos are ticked. */
const EndRoom = 48;

const NoSections: readonly Section[] = [];

interface PhotoGridProps {
  onOpen?: (() => void) | undefined;
}

/**
 * All photos of the folder, in rows. A press opens a photo where there is
 * something to open, and ticks it once another is ticked. Otherwise it goes to
 * the photo, as in the row.
 */
export function PhotoGrid({ onOpen }: PhotoGridProps) {
  const t = useWords();
  const ref = useRef<HTMLDivElement>(null);
  const gallery = useGallery();
  const sections = useSections(gallery.files);
  const { rows, columns, height, onScroll } = useGridRows(ref, {
    ...gallery,
    // Beside a photo there is no room for more than the photos.
    sections: onOpen ? sections : NoSections,
    endRoom: onOpen ? EndRoom : 0,
  });
  return (
    <PhotoMenu onOpen={onOpen}>
      <div
        ref={ref}
        role="group"
        aria-label={t("photos.all")}
        onScroll={onScroll}
        className="bg-body h-full min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <div className="relative w-full" style={{ height }}>
          {rows.map(({ row, start }) =>
            row._tag === "scene" ? (
              <div
                key={`scene ${row.section.scene.number}`}
                className="absolute w-full"
                style={{ height: SceneHeight, top: start }}
              >
                <SceneHeading section={row.section} />
              </div>
            ) : (
              <div
                key={row.first}
                className="absolute grid w-full"
                style={{
                  gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                  top: start,
                }}
              >
                <RowPhotos {...{ ...row, onOpen }} />
              </div>
            ),
          )}
        </div>
      </div>
    </PhotoMenu>
  );
}

/** What a press on a photo does: opens it, ticks it or goes to it. */
function usePress({ onOpen }: PhotoGridProps) {
  const pick = useAtomSet(pickAtom);
  const isTicking = useAtomValue(isChoosingAtom);
  const hasSeveral = useAtomValue(chosenAtom).size > 1;
  return (index: number, event: MouseEvent) => {
    if (!onOpen) {
      pick({ index, ...howToVisit(event) });
      return;
    }
    const { more } = howToPick(event);
    const isChoosing = isTicking || hasSeveral;
    const press = pressInLibrary({ more, isChoosing });
    pick({ index, more: press === "open" ? undefined : press });
    if (press === "open") onOpen();
  };
}

function RowPhotos({
  first,
  count,
  onOpen,
}: PhotoGridProps & { first: number; count: number }) {
  const { files, selectedIndex } = useGallery();
  const chosen = useAtomValue(chosenAtom);
  const pick = useAtomSet(pickAtom);
  const press = usePress({ onOpen });
  const showsTools = useShowsTools();
  const goesByKeys = useGoesByKeys();
  /** Among photos to open, only who can't point at one is shown which it is. */
  const showsCurrent = !onOpen || goesByKeys || showsTools;
  return files
    .slice(first, first + count)
    .map((fileItem, i) => (
      <GridPhoto
        key={fileItem.name}
        fileItem={fileItem}
        isSelected={first + i === selectedIndex}
        isChosen={chosen.has(fileItem.name)}
        showsCurrent={showsCurrent}
        isAlone={!onOpen && files.length < 2}
        onPick={(more) => pick({ index: first + i, more })}
        onSelect={(event) => press(first + i, event)}
      />
    ));
}
