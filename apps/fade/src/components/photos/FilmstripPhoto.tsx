import type { CSSProperties } from "react";
import type { PickAction } from "../../lib/photos/chosen-atoms";
import type { FileItem } from "../../lib/photos/fs";
import { PhotoAttribute } from "../../hooks/photos/usePhotoItems";
import { howToPick } from "../../lib/photos/chosen-atoms";
import { PhotoKey } from "./PhotoKey";
import { PhotoTick } from "./PhotoTick";

const borderOf = (isSelected: boolean, isChosen: boolean) => {
  if (isSelected) return "border-accent-bg";
  return isChosen ? "border-border-strong" : "border-transparent";
};

/** One photo of the row. */
export function FilmstripPhoto({
  fileItem,
  isSelected,
  isChosen,
  isAlone,
  onPick,
  style,
}: {
  fileItem: FileItem;
  isSelected: boolean;
  isChosen: boolean;
  /** Whether there is no other photo to choose with it. */
  isAlone: boolean;
  onPick: (more: PickAction["more"]) => void;
  style: CSSProperties;
}) {
  const { name } = fileItem;
  return (
    <div
      {...{ [PhotoAttribute]: name }}
      className="group absolute top-0.5 left-0"
      style={style}
    >
      <PhotoKey
        {...{ fileItem, isSelected, isChosen }}
        className={`hover:border-secondary/50 cursor-pointer transition ${borderOf(isSelected, isChosen)}`}
        onHold={() => onPick("hold")}
        onPress={(event) => onPick(howToPick(event).more ?? "visit")}
      >
        <div
          className={`pointer-events-none absolute inset-0 ${
            isSelected ? "" : "bg-linear-to-t from-black/30 to-transparent"
          }`}
        />
      </PhotoKey>
      {!isAlone && (
        <PhotoTick isSmall {...{ name, isSelected, isChosen, onPick }} />
      )}
    </div>
  );
}
