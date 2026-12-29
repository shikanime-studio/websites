import type { CurveControl } from "@shikanime-studio/images";
import type { PointerEvent } from "react";
import { useAtomValue } from "@effect/atom-react";
import { controlCurveAt, measureColor } from "@shikanime-studio/images";
import { useRef } from "react";
import { pointedColorAtom } from "../../lib/scopes/scope-atoms";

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
const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

/** What the places from left to right stand for, as colors under the plot. */
const Grounds: Readonly<Record<CurveControl["axis"], string>> = {
  tone: "linear-gradient(to right, black, white)",
  saturation: "linear-gradient(to right, #808080, #ff4d00)",
  hue: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)",
};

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
    clamp(isLevel ? 0.5 + value / limit / 2 : value, 0, 1);
  const toY = (value: number) => (1 - heightOf(value)) * height;
  const path = Samples.map(
    (x) => `${x * 100},${toY(controlCurveAt(control, values, x))}`,
  ).join(" L");

  const drag =
    (param: string, at: number) => (event: PointerEvent<SVGCircleElement>) => {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
      const box = ref.current!.getBoundingClientRect();
      const share = (event.clientY - box.top) / box.height;
      const y = clamp(1 - (share * (height + 8) - 4) / height, 0, 1);
      const value = isLevel ? (y - 0.5) * 2 * limit : y - at;
      onChange(param, Math.round(clamp(value, -limit, limit) * 100) / 100);
    };

  return (
    <div className="border-border border bg-black">
      <svg
        ref={ref}
        viewBox={`-4 -4 108 ${height + 8}`}
        role="img"
        aria-label={label}
        className="block w-full touch-none overflow-visible"
      >
        <path
          d={`M25,0V${height}M50,0V${height}M75,0V${height}M0,${height / 4}H100M0,${height / 2}H100M0,${height * 0.75}H100${isLevel ? "" : `M0,${height}L100,0`}`}
          className="stroke-white/15"
          strokeWidth={0.5}
          fill="none"
        />
        <PointedLine axis={axis} height={height} />
        <path d={`M${path}`} stroke={color} strokeWidth={1.5} fill="none" />
        {points.map(({ param, at }, i) => (
          <circle
            key={param}
            data-knot={param}
            cx={at * 100}
            cy={toY(isLevel ? values[i]! : at + values[i]!)}
            r={3.5}
            fill={color}
            className="cursor-ns-resize"
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={drag(param, at)}
            onDoubleClick={() => onChange(param, 0)}
          />
        ))}
      </svg>
      <div
        className="mx-[3.7%] mb-1 h-1"
        style={{ background: Grounds[axis] }}
      />
    </div>
  );
}

/** Where the color under the pointer is on the curve. */
function PointedLine({
  axis,
  height,
}: {
  axis: CurveControl["axis"];
  height: number;
}) {
  const pointed = useAtomValue(pointedColorAtom);
  if (!pointed) return null;
  const { hue, chroma, brightness } = measureColor(pointed.color);
  // A gray has no hue.
  if (axis === "hue" && chroma < 0.02) return null;
  const x = { hue, saturation: chroma, tone: brightness }[axis] * 100;
  return (
    <path
      data-mark
      d={`M${x},0V${height}`}
      className="stroke-white/70"
      strokeWidth={0.75}
      strokeDasharray="2 2"
    />
  );
}
