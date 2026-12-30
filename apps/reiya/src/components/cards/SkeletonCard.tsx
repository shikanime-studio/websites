import { Skeleton } from "@astryxdesign/core/Skeleton";
import * as stylex from "@stylexjs/stylex";

const styles = stylex.create({
  picture: { aspectRatio: "16 / 9" },
});

/** As tall as an `ItemCard`, so that what is below stays when that is there. */
export function SkeletonCard() {
  return (
    <div className="flex w-full flex-col gap-3">
      <Skeleton height="auto" radius={4} xstyle={styles.picture} />

      <div className="flex flex-col gap-1">
        <Skeleton width="75%" height={19} />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Skeleton width={20} height={20} radius="rounded" />
            <Skeleton width={96} height={16} />
          </div>
          <Skeleton width={64} height={16} />
        </div>
      </div>
    </div>
  );
}
