import type { PointsControl } from "@shikanime-studio/images";
import { paramsOf, toneCurveOf } from "@shikanime-studio/images";
import { memo } from "react";
import { curvePath } from "../../lib/edits/curve-path";

interface CurveTraceProps {
  control: PointsControl;
  values: Readonly<Record<string, number>>;
  color: string;
}

/** Everything that its line depends on. */
const drawnBy = (control: PointsControl) => [
  ...paramsOf(control),
  ...control.over.points.map(({ param }) => param),
];

/**
 * The curve of another channel, thin behind the one that is worked on. While
 * that one is dragged, this one stays as it is.
 */
export const CurveTrace = memo(
  ({ control, values, color }: CurveTraceProps) => {
    const at = toneCurveOf(control, values);
    const { path, isLine } = curvePath((x) => at(x).y);
    if (isLine) return null;
    return (
      <path
        data-trace
        d={path}
        stroke={color}
        strokeWidth={1}
        className="opacity-70"
        fill="none"
      />
    );
  },
  (before, now) =>
    before.control === now.control &&
    before.color === now.color &&
    drawnBy(now.control).every(
      (param) => before.values[param] === now.values[param],
    ),
);
