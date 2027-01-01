import type { CurveId } from "../../lib/edits/curve-picks";
import type { GradingPoint } from "../../lib/edits/grading-points";
import type { Changes, PlotPoint, Values } from "../../lib/edits/plot-points";
import { useAmount } from "../../i18n/amounts";
import { useWords } from "../../i18n/messages";
import { toneStrip } from "../../lib/edits/tone-strip";
import { CurveEditor } from "./CurveEditor";

interface ToneStripProps {
  id: CurveId;
  label: string;
  points: readonly GradingPoint[];
  values: Values;
  /** What a point is called, by its parameter. */
  nameOf: (param: string) => string;
  onSet: (changes: Changes) => void;
}

/** It only goes from left to right. */
const Height = 8;

/** Of which tones some points are, from black to white, to pull them along. */
export function ToneStrip({
  id,
  label,
  points,
  values,
  nameOf,
  onSet,
}: ToneStripProps) {
  const t = useWords();
  const amount = useAmount();
  const placed = points.flatMap(({ place, ...point }) =>
    place === undefined ? [] : [{ ...point, place }],
  );
  if (placed.length === 0) return null;
  const called = ({ param = "" }: PlotPoint) => nameOf(param);
  return (
    <CurveEditor
      {...{ id, label, onSet }}
      {...{ axis: "tone", from: "strip", height: Height, ground: undefined }}
      color="white"
      curve={toneStrip(placed, values)}
      nameOf={(point) => t("strip.point", { name: called(point) })}
      say={(point) => ({
        ...{ least: 0, now: point.x },
        text: t("strip.at", { name: called(point), at: amount(point.x) }),
      })}
    >
      {null}
    </CurveEditor>
  );
}
