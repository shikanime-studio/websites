import type { PointsControl } from "@shikanime-studio/images";
import type { LevelsOf } from "./PlotLevels";
import { toneCurveOf } from "@shikanime-studio/images";
import { useState } from "react";
import { useCurveDrag } from "../../hooks/edits/useCurveDrag";
import { curvePath } from "../../lib/edits/curve-path";
import {
  movePoint,
  removePoint,
  tonePoints,
} from "../../lib/edits/tone-points";
import { CurveHandle } from "./CurveHandle";
import { CurvePointBar } from "./CurvePointBar";
import { CurveTrace } from "./CurveTrace";
import { PlotFrame } from "./PlotFrame";
import { PlotLevels } from "./PlotLevels";
import { PlotLine } from "./PlotLine";

interface ToneCurveProps {
  label: string;
  control: PointsControl;
  values: Readonly<Record<string, number>>;
  /** Where each point is when nothing was done to it. */
  defaults: Readonly<Record<string, number>>;
  color: string;
  /** Whose levels to show behind it. */
  levels: LevelsOf;
  /** The curves of the other channels, shown behind it. */
  others: ReadonlyArray<{
    readonly control: PointsControl;
    readonly color: string;
  }>;
  onChange: (param: string, value: number) => void;
}

/** A curve that bends through points put anywhere on it. */
export function ToneCurve({
  label,
  control,
  values,
  defaults,
  color,
  levels,
  others,
  onChange,
}: ToneCurveProps) {
  const [chosen, setChosen] = useState<number | null>(null);
  const points = tonePoints(control, values);
  const at = toneCurveOf(control, values);
  const line = curvePath((x) => at(x).y);
  const out = curvePath((x) => at(x).out);

  const set = (changes: Readonly<Record<string, number>>) => {
    for (const [param, value] of Object.entries(changes)) {
      if (values[param] !== value) onChange(param, value);
    }
  };
  const remove = (slot: number) => {
    set(removePoint(control, defaults, slot));
    setChosen(null);
  };
  const drag = useCurveDrag({
    ...{ control, values },
    ...{ onSet: set, onChoose: setChosen, onRemove: remove },
  });

  return (
    <div className="flex flex-col gap-1">
      {/* On a phone all of it fits, with room beside it to scroll by. */}
      <div className="w-full max-md:portrait:mx-auto max-md:portrait:max-w-[28dvh]">
        <PlotFrame
          role="group"
          aria-label={label}
          {...{ axis: "tone", from: "diagonal", height: 100 }}
          ground={control.ground}
          {...drag}
        >
          <PlotLevels of={levels} />
          {others.map((other) => (
            <CurveTrace key={other.control.group} {...other} values={values} />
          ))}
          <PlotLine path={line.path} color={color} />
          {/* What comes out, where strength or limits hold it back. */}
          {out.path !== line.path && (
            <path
              data-out
              d={out.path}
              stroke="white"
              strokeWidth={1}
              strokeDasharray="3 2"
              fill="none"
            />
          )}
          {points.map((point, i) => (
            <CurveHandle
              key={point.slot}
              {...{ point, color, number: i + 1, count: points.length }}
              state={point.slot === chosen ? "chosen" : "idle"}
              onChoose={() => setChosen(point.slot)}
              onMove={(to) => set(movePoint(control, values, point.slot, to))}
              onRemove={() => remove(point.slot)}
            />
          ))}
        </PlotFrame>
      </div>
      <CurvePointBar
        {...{ control, values }}
        chosen={points.find(({ slot }) => slot === chosen)}
        onAdd={({ slot, changes }) => {
          set(changes);
          setChosen(slot);
        }}
        onRemove={remove}
      />
    </div>
  );
}
