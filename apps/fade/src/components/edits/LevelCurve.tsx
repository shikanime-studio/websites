import type { CurveControl } from "@shikanime-studio/images";
import { useAmount } from "../../i18n/amounts";
import { useWords } from "../../i18n/messages";
import { curvePath } from "../../lib/edits/curve-path";
import { levelCurve, levelOf } from "../../lib/edits/level-points";
import { CurveEditor } from "./CurveEditor";
import { PlotLine } from "./PlotLine";

interface LevelCurveProps {
  /** The id of what has it. */
  module: string;
  label: string;
  control: CurveControl;
  values: Readonly<Record<string, number>>;
  color: string;
  onSet: (changes: Readonly<Record<string, number>>) => void;
}

/** It is wide and low, to have a place for each hue. */
const Height = 60;

/** A curve that starts level, such as over the hues. */
export function LevelCurve({
  module,
  label,
  control,
  values,
  color,
  onSet,
}: LevelCurveProps) {
  const t = useWords();
  const amount = useAmount();
  const { axis, ground } = control;
  const curve = levelCurve(control, values);
  return (
    <CurveEditor
      id={{ module, label: control.label, group: control.group }}
      {...{ label, axis, ground, color, curve, onSet }}
      {...{ from: "level", height: Height }}
      say={({ x, y }) => {
        const now = levelOf(y);
        const at = axis === "hue" ? `${Math.round(x * 360)}°` : amount(x);
        const by = `${now > 0 ? "+" : ""}${amount(now)}`;
        return { now, least: -1, text: t("curve.by", { at, by }) };
      }}
    >
      <PlotLine path={curvePath(curve.at, Height).path} color={color} />
    </CurveEditor>
  );
}
