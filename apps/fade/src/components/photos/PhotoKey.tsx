import type { MouseEvent, ReactNode } from "react";
import type { FileItem } from "../../lib/photos/fs";
import { StudioLoading } from "@shikanime-studio/design";
import { Suspense, useId } from "react";
import { useHold } from "../../hooks/photos/useHold";
import { useWords } from "../../i18n/messages";
import { RatingMarks } from "../ratings/RatingMarks";
import { FaultMarks } from "../shoot/FaultMarks";
import { Thumbnail } from "./Thumbnail";

interface PhotoKeyProps {
  fileItem: FileItem;
  isSelected: boolean;
  /** Whether it is one of those chosen together. */
  isChosen: boolean;
  className: string;
  onHold: () => void;
  onPress: (event: MouseEvent) => void;
  /** What lies over its picture. */
  children?: ReactNode;
}

/** A photo to press or to hold, which is there before its picture. */
export function PhotoKey({
  fileItem,
  isSelected,
  isChosen,
  className,
  onHold,
  onPress,
  children,
}: PhotoKeyProps) {
  const t = useWords();
  const hold = useHold(onHold);
  const faults = useId();
  const rating = useId();
  return (
    <button
      {...hold}
      type="button"
      aria-label={t("photos.select", { name: fileItem.name })}
      aria-current={isSelected}
      aria-pressed={isChosen}
      aria-describedby={`${rating} ${faults}`}
      className={`bg-card relative h-full w-full touch-manipulation select-none overflow-hidden border-2 p-0 ${className}`}
      onClick={onPress}
    >
      <Suspense fallback={<StudioLoading />}>
        <Thumbnail fileItem={fileItem} />
        {children}
      </Suspense>
      <RatingMarks fileItem={fileItem} id={rating} />
      <FaultMarks fileItem={fileItem} id={faults} />
    </button>
  );
}
