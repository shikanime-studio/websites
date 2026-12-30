import type { CSSProperties } from "react";
import type { PickAction } from "../../lib/photos/chosen-atoms";
import type { FileItem } from "../../lib/photos/fs";
import { StudioLoading } from "@shikanime-studio/design";
import { Suspense, useId } from "react";
import { useHold } from "../../hooks/photos/useHold";
import { PhotoAttribute } from "../../hooks/photos/usePhotoItems";
import { useWords } from "../../i18n/messages";
import { howToPick } from "../../lib/photos/chosen-atoms";
import { RatingMarks } from "../ratings/RatingMarks";
import { FaultMarks } from "../shoot/FaultMarks";
import { ChosenMark } from "./ChosenMark";
import { Thumbnail } from "./Thumbnail";

const itemClass = (isSelected: boolean, isChosen: boolean) =>
  `bg-card hover:border-secondary/50 absolute top-0.5 left-0 cursor-pointer touch-manipulation select-none overflow-hidden border-2 p-0 transition ${
    isSelected
      ? "border-accent-bg"
      : isChosen
        ? "border-border-strong"
        : "border-transparent"
  }`;

/** One photo of the row, which is there before its picture. */
export function FilmstripPhoto({
  fileItem,
  isSelected,
  isChosen,
  onPick,
  style,
}: {
  fileItem: FileItem;
  isSelected: boolean;
  isChosen: boolean;
  onPick: (more: PickAction["more"]) => void;
  style: CSSProperties;
}) {
  const t = useWords();
  const { name } = fileItem;
  const hold = useHold(() => onPick("hold"));
  const faults = useId();
  const rating = useId();

  return (
    <button
      {...hold}
      {...{ [PhotoAttribute]: name }}
      className={itemClass(isSelected, isChosen)}
      style={style}
      onClick={(event) => onPick(howToPick(event).more)}
      aria-label={t("photos.select", { name })}
      aria-current={isSelected ? "true" : "false"}
      aria-pressed={isChosen}
      aria-describedby={`${rating} ${faults}`}
    >
      <Suspense fallback={<StudioLoading />}>
        <Thumbnail fileItem={fileItem} />
        <div
          className={`pointer-events-none absolute inset-0 ${
            isSelected ? "" : "bg-linear-to-t from-black/30 to-transparent"
          }`}
        />
      </Suspense>
      <RatingMarks fileItem={fileItem} id={rating} />
      <FaultMarks fileItem={fileItem} id={faults} />
      <ChosenMark isSelected={isSelected} isChosen={isChosen} />
    </button>
  );
}
