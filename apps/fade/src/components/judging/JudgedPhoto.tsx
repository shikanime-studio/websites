import type { useCloseDrag } from "../../hooks/judging/useCloseDrag";
import type { FileItem } from "../../lib/photos/fs";
import type { RatingChange } from "../../lib/ratings/ratings";
import { useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { ratingAtom } from "../../lib/ratings/ratings-atoms";
import { RateButtons } from "../ratings/RateButtons";
import { LargePhoto } from "./LargePhoto";

interface JudgedPhotoProps {
  fileItem: FileItem;
  /** Whether the keys are for this one. */
  isAt: boolean;
  drag: ReturnType<typeof useCloseDrag>;
  onTurnTo: () => void;
  onRate: (change: RatingChange) => void;
}

/** One of the photos side by side, with its stars and marks under it. */
export function JudgedPhoto({
  fileItem,
  isAt,
  drag: { wasDragged, handlers },
  onTurnTo,
  onRate,
}: JudgedPhotoProps) {
  const t = useWords();
  const rating = useAtomValue(ratingAtom(fileItem.key));
  const { name } = fileItem;
  return (
    <div
      className={`flex min-h-0 min-w-0 flex-1 flex-col border-2 ${isAt ? "border-accent-bg" : "border-transparent"}`}
    >
      <button
        type="button"
        aria-label={t("photos.select", { name })}
        aria-current={isAt}
        className="focus-visible:outline-accent-bg hover:bg-muted min-h-0 w-full flex-1 touch-none border-0 bg-transparent p-1 focus-visible:outline-2"
        {...handlers}
        onClick={() => {
          if (!wasDragged()) onTurnTo();
        }}
      >
        <span
          className={`block h-full w-full ${rating.flag === "rejected" ? "opacity-25" : ""}`}
        >
          <LargePhoto fileItem={fileItem} />
        </span>
      </button>
      <div className="shrink-0 pb-1">
        <RateButtons
          rating={rating}
          label={t("rating.of", { name })}
          onStars={(stars) => onRate({ stars })}
          onFlag={(flag) => onRate({ flag })}
        />
      </div>
    </div>
  );
}
