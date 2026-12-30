import type { PointsControl } from "@shikanime-studio/images";
import type { Channel } from "../../lib/edits/curve-picks";
import { toneCurveOf } from "@shikanime-studio/images";
import { useAmount } from "../../i18n/amounts";
import { useWords } from "../../i18n/messages";
import { curvePath } from "../../lib/edits/curve-path";
import { toneCurve } from "../../lib/edits/tone-points";
import { CurveEditor } from "./CurveEditor";
import { CurveTrace } from "./CurveTrace";
import { PlotLevels } from "./PlotLevels";
import { PlotLine } from "./PlotLine";

interface ToneCurveProps {
  /** The id of what has it. */
  module: string;
  label: string;
  control: PointsControl;
  values: Readonly<Record<string, number>>;
  /** Where each point is when nothing was done to it. */
  defaults: Readonly<Record<string, number>>;
  color: string;
  /** Whose levels to show behind it. */
  levels: Channel;
  /** The curves of the other channels, shown behind it. */
  others: ReadonlyArray<{
    readonly control: PointsControl;
    readonly color: string;
  }>;
  onSet: (changes: Readonly<Record<string, number>>) => void;
}

/** A curve that bends through points put anywhere on it. */
export function ToneCurve({
  module,
  label,
  control,
  values,
  defaults,
  color,
  levels,
  others,
  onSet,
}: ToneCurveProps) {
  const t = useWords();
  const amount = useAmount();
  const curve = toneCurve(control, values, defaults);
  const curveAt = toneCurveOf(control, values);
  const { path } = curvePath(curve.at);
  const out = curvePath((x) => curveAt(x).out);
  return (
    <CurveEditor
      id={{ module, label: control.label, group: control.group }}
      {...{ label, color, curve, onSet, ground: control.ground }}
      {...{ axis: "tone", from: "diagonal", height: 100 }}
      say={({ x, y }) => ({
        least: 0,
        now: Math.round(y * 100) / 100,
        text: t("curve.at", { from: amount(x), to: amount(y) }),
      })}
    >
      <PlotLevels of={levels} />
      {others.map((other) => (
        <CurveTrace key={other.control.group} {...other} values={values} />
      ))}
      <PlotLine path={path} color={color} />
      {/* What comes out, where strength or limits hold it back. */}
      {out.path !== path && (
        <path
          data-out
          d={out.path}
          stroke="white"
          strokeWidth={1}
          strokeDasharray="3 2"
          fill="none"
        />
      )}
    </CurveEditor>
  );
}
