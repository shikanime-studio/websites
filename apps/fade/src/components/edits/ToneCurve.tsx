import type { PointsControl } from "@shikanime-studio/images";
import { toneCurveAt } from "@shikanime-studio/images";
import { useState } from "react";
import { useCurveDrag } from "../../hooks/edits/useCurveDrag";
import {
  movePoint,
  removePoint,
  tonePoints,
} from "../../lib/edits/tone-points";
import { CurveHandle } from "./CurveHandle";
import { CurvePointBar } from "./CurvePointBar";
import { PlotFrame } from "./PlotFrame";
import { PlotLine } from "./PlotLine";

interface ToneCurveProps {
  label: string;
  control: PointsControl;
  values: Readonly<Record<string, number>>;
  /** Where each point is when nothing was done to it. */
  defaults: Readonly<Record<string, number>>;
  color: string;
  onChange: (param: string, value: number) => void;
}

const Samples = Array.from({ length: 129 }, (_, i) => i / 128);

/** A curve that bends through points put anywhere on it. */
export function ToneCurve({
  label,
  control,
  values,
  defaults,
  color,
  onChange,
}: ToneCurveProps) {
  const [chosen, setChosen] = useState<number | null>(null);
  const points = tonePoints(control, values);
  const path = Samples.map((x) => {
    const { y } = toneCurveAt(control, values, x);
    return `${x * 100},${((1 - y) * 100).toFixed(2)}`;
  }).join(" L");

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
          <PlotLine path={`M${path}`} color={color} />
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
