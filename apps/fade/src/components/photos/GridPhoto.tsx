import type { MouseEvent } from "react";
import type { PickAction } from "../../lib/photos/chosen-atoms";
import type { FileItem } from "../../lib/photos/fs";
import { StudioLoading } from "@shikanime-studio/design";
import { Suspense, useId } from "react";
import { useHold } from "../../hooks/photos/useHold";
import { PhotoAttribute } from "../../hooks/photos/usePhotoItems";
import { useWords } from "../../i18n/messages";
import { RatingMarks } from "../ratings/RatingMarks";
import { FaultMarks } from "../shoot/FaultMarks";
import { PhotoTick } from "./PhotoTick";
import { Thumbnail } from "./Thumbnail";

/** One photo of the grid. */
export function GridPhoto({
  fileItem,
  isSelected,
  isChosen,
  showsCurrent,
  isAlone,
  onPick,
  onSelect,
}: {
  fileItem: FileItem;
  isSelected: boolean;
  /** Whether it is one of those chosen together. */
  isChosen: boolean;
  /** Whether the one on screen is marked, also when it is not ticked. */
  showsCurrent: boolean;
  /** Whether there is no other photo to choose with it. */
  isAlone: boolean;
  onPick: (more: PickAction["more"]) => void;
  onSelect: (event: MouseEvent) => void;
}) {
  const t = useWords();
  const hold = useHold(() => onPick("hold"));
  const faults = useId();
  const rating = useId();
  return (
    <div
      {...{ [PhotoAttribute]: fileItem.name }}
      className="relative aspect-square"
    >
      <button
        {...hold}
        type="button"
        aria-label={t("photos.select", { name: fileItem.name })}
        aria-current={isSelected}
        aria-pressed={isChosen}
        aria-describedby={`${rating} ${faults}`}
        className={`bg-card relative h-full w-full touch-manipulation select-none overflow-hidden border-2 p-0 ${
          isChosen || (isSelected && showsCurrent)
            ? "border-accent-bg"
            : "border-transparent"
        }`}
        onClick={onSelect}
      >
        <Suspense fallback={<StudioLoading />}>
          <Thumbnail fileItem={fileItem} />
        </Suspense>
        <RatingMarks fileItem={fileItem} id={rating} />
        <FaultMarks fileItem={fileItem} id={faults} />
      </button>
      {!isAlone && (
        <PhotoTick
          name={fileItem.name}
          isSelected={isSelected}
          isChosen={isChosen}
          onPick={onPick}
        />
      )}
    </div>
  );
}
