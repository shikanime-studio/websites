import type { CurveControl } from "@shikanime-studio/images";
import type { PointerEvent } from "react";
import { controlCurveAt } from "@shikanime-studio/images";
import * as Num from "effect/Number";
import { useRef } from "react";
import { PlotFrame } from "./PlotFrame";
import { PlotLine } from "./PlotLine";

interface CurvePlotProps {
  label: string;
  control: CurveControl;
  /** Of each point: how far it is from where it does nothing. */
  values: readonly number[];
  /** The most a point can be away from there. */
  limit: number;
  color: string;
  onChange: (param: string, value: number) => void;
}

const Samples = Array.from({ length: 97 }, (_, i) => i / 96);
/** A curve whose points can be dragged. The sliders below do the same. */
export function CurvePlot({
  label,
  control,
  values,
  limit,
  color,
  onChange,
}: CurvePlotProps) {
  const ref = useRef<SVGSVGElement>(null);
  const { axis, from, points } = control;
  const isLevel = from === "level";
  // A curve over hues is wide and low, to have a place for each of them.
  const height = isLevel ? 60 : 100;
  /** How high in the plot, from 0 at the bottom to 1. */
  const heightOf = (value: number) =>
    Num.clamp(isLevel ? 0.5 + value / limit / 2 : value, {
      minimum: 0,
      maximum: 1,
    });
  const toY = (value: number) => (1 - heightOf(value)) * height;
  const path = Samples.map(
    (x) => `${x * 100},${toY(controlCurveAt(control, values, x))}`,
  ).join(" L");

  const drag =
    (param: string, at: number) => (event: PointerEvent<SVGCircleElement>) => {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
      const box = ref.current!.getBoundingClientRect();
      const share = (event.clientY - box.top) / box.height;
      const y = Num.clamp(1 - (share * (height + 8) - 4) / height, {
        minimum: 0,
        maximum: 1,
      });
      const value = isLevel ? (y - 0.5) * 2 * limit : y - at;
      onChange(
        param,
        Math.round(
          Num.clamp(value, { minimum: -limit, maximum: limit }) * 100,
        ) / 100,
      );
    };

  return (
    <PlotFrame
      ref={ref}
      role="img"
      aria-label={label}
      {...{ axis, from, height }}
      ground={control.ground}
    >
      <PlotLine path={`M${path}`} color={color} />
      {points.map(({ param, at }, i) => (
        <circle
          key={param}
          data-knot={param}
          cx={at * 100}
          cy={toY(isLevel ? values[i]! : at + values[i]!)}
          r={3.5}
          fill={color}
          stroke="black"
          strokeWidth={0.75}
          className="cursor-ns-resize"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={drag(param, at)}
          onDoubleClick={() => onChange(param, 0)}
        />
      ))}
    </PlotFrame>
  );
}
