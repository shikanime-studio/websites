import { StudioWaiting } from "@shikanime-studio/design";
import { GalleryColumns, GalleryItem } from "../gallery/GalleryColumns";
import { SkeletonCard } from "./SkeletonCard";

/** As many as fill the first screen. */
const CARDS = [0, 1, 2, 3, 4, 5, 6, 7] as const;

/** The outline of a row of cards that scrolls sideways. */
export function CardRowLoading() {
  return (
    <StudioWaiting>
      <div className="flex gap-4 overflow-hidden">
        {CARDS.slice(0, 4).map((card) => (
          <div
            className="w-70 min-w-70 sm:w-[320px] sm:min-w-[320px]"
            key={card}
          >
            <SkeletonCard />
          </div>
        ))}
      </div>
    </StudioWaiting>
  );
}

/** The outline of a gallery, over all of its columns. */
export function GalleryLoading() {
  return (
    <div className="w-full [column-span:all]">
      <StudioWaiting>
        <GalleryColumns>
          {CARDS.map((card) => (
            <GalleryItem key={card}>
              <SkeletonCard />
            </GalleryItem>
          ))}
        </GalleryColumns>
      </StudioWaiting>
    </div>
  );
}
