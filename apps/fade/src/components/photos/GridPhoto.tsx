import type { MouseEvent } from "react";
import type { PickAction } from "../../lib/photos/chosen-atoms";
import type { FileItem } from "../../lib/photos/fs";
import { PhotoAttribute } from "../../hooks/photos/usePhotoItems";
import { PhotoKey } from "./PhotoKey";
import { PhotoTick } from "./PhotoTick";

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
  const { name } = fileItem;
  const isMarked = isChosen || (isSelected && showsCurrent);
  return (
    <div {...{ [PhotoAttribute]: name }} className="relative aspect-square">
      <PhotoKey
        {...{ fileItem, isSelected, isChosen }}
        className={isMarked ? "border-accent-bg" : "border-transparent"}
        onHold={() => onPick("hold")}
        onPress={onSelect}
      />
      {!isAlone && <PhotoTick {...{ name, isSelected, isChosen, onPick }} />}
    </div>
  );
}
