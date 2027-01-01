import { Skeleton } from "@astryxdesign/core/Skeleton";
import { StudioWaiting } from "@shikanime-studio/design";
import * as stylex from "@stylexjs/stylex";
import { GalleryColumns, GalleryItem } from "../gallery/GalleryColumns";

const styles = stylex.create({
  picture: { aspectRatio: "16 / 9" },
});

/** As tall as an `ItemCard`, so that what is below stays when that is there. */
function SkeletonCard() {
  return (
    <div className="flex w-full flex-col gap-3">
      <Skeleton height="auto" radius={4} xstyle={styles.picture} />

      <div className="flex flex-col gap-1">
        <Skeleton width="75%" height={19} />

        <div className="flex items-center gap-2">
          <Skeleton width={20} height={20} radius="rounded" />
          <Skeleton width={96} height={16} />
        </div>
      </div>
    </div>
  );
}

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
