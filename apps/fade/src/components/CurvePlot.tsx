import type { PointerEvent } from "react";
import { CurveKnots, curveThrough } from "@shikanime-studio/images";
import { useRef } from "react";
import { useWords } from "../i18n/messages";

interface CurvePlotProps {
  /** How far each point is from the straight line, from black to white. */
  offsets: readonly number[];
  /** The most a point can be away from it. */
  limit: number;
  color: string;
  onChange: (index: number, offset: number) => void;
}

const Samples = Array.from({ length: 65 }, (_, i) => i / 64);
const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

/** A tone curve whose points can be dragged. The sliders below do the same. */
export function CurvePlot({
  offsets,
  limit,
  color,
  onChange,
}: CurvePlotProps) {
  const t = useWords();
  const ref = useRef<SVGSVGElement>(null);
  const heights = offsets.map((offset, i) => clamp(i / 4 + offset, 0, 1));
  const path = Samples.map((x) => {
    const y = clamp(curveThrough(heights, x), 0, 1);
    return `${x * 100},${100 - y * 100}`;
  }).join(" L");

  const drag = (index: number) => (event: PointerEvent<SVGCircleElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const { top, height } = ref.current!.getBoundingClientRect();
    const y = clamp(1.04 - ((event.clientY - top) / height) * 1.08, 0, 1);
    const offset = clamp(y - index / 4, -limit, limit);
    onChange(index, Math.round(offset * 100) / 100);
  };

  return (
    <svg
      ref={ref}
      viewBox="-4 -4 108 108"
      role="img"
      aria-label={t("curve.plot")}
      className="border-border w-full touch-none overflow-visible border bg-black"
    >
      <path
        d="M25,0V100M50,0V100M75,0V100M0,25H100M0,50H100M0,75H100M0,100L100,0"
        className="stroke-white/15"
        strokeWidth={0.5}
        fill="none"
      />
      <path d={`M${path}`} stroke={color} strokeWidth={1.5} fill="none" />
      {heights.map((height, i) => (
        <circle
          key={CurveKnots[i]}
          data-knot={CurveKnots[i]}
          cx={i * 25}
          cy={100 - height * 100}
          r={3.5}
          fill={color}
          className="cursor-ns-resize"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={drag(i)}
          onDoubleClick={() => onChange(i, 0)}
        />
      ))}
    </svg>
  );
}
