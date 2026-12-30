import type { Histogram } from "@shikanime-studio/images";
import { useAtomValue } from "@effect/atom-react";
import { levelsPath } from "../../lib/edits/curve-path";
import { selectedDrawingAtom } from "../../lib/photos/gallery-atoms";

/** Whose levels: those of one channel, or of all of them together. */
export type LevelsOf = keyof Histogram | "all";

const countsOf = (levels: Histogram, of: LevelsOf) =>
  of === "all"
    ? levels.r.map((red, i) => red + levels.g[i]! + levels.b[i]!)
    : levels[of];

/** How much of the photo, as it is now, has each brightness. */
export function PlotLevels({ of }: { of: LevelsOf }) {
  const levels = useAtomValue(selectedDrawingAtom)?.histogram;
  if (!levels) return null;
  return (
    <path
      data-levels
      d={levelsPath(countsOf(levels, of), 0.6)}
      className="fill-white/25"
    />
  );
}
