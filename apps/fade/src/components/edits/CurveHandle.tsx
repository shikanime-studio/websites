import type { KeyboardEvent } from "react";
import type { Place, PlotPoint, Said } from "../../lib/edits/plot-points";
import { useWords } from "../../i18n/messages";

interface CurveHandleProps {
  point: PlotPoint;
  said: Said;
  /** What it is called, where that is not said beside it. */
  name: string | undefined;
  /** Of the plot, which is 100 wide. */
  height: number;
  /** Among those that are there, from left to right, and how many there are. */
  number: number;
  count: number;
  color: string;
  state: "chosen" | "idle";
  onChoose: () => void;
  onMove: (to: Place) => void;
  onRemove: () => void;
}

const Steps: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-0.01, 0],
  ArrowRight: [0.01, 0],
  ArrowUp: [0, 0.01],
  ArrowDown: [0, -0.01],
};

/** A point on the plot of a tone curve. The plot itself is what is dragged. */
export function CurveHandle({
  point: { slot, x, y, param },
  said,
  name,
  height,
  number,
  count,
  color,
  state,
  onChoose,
  onMove,
  onRemove,
}: CurveHandleProps) {
  const t = useWords();
  const press = (event: KeyboardEvent) => {
    const step = Steps[event.key];
    if (step) {
      const by = event.shiftKey ? 10 : 1;
      onMove({ x: x + step[0] * by, y: y + step[1] * by });
    } else if (event.key === "Delete" || event.key === "Backspace") {
      onRemove();
    } else return;
    event.preventDefault();
  };

  return (
    <g
      role="slider"
      tabIndex={0}
      data-point={slot}
      data-knot={param}
      aria-label={name ?? t("curve.point", { number, count })}
      aria-valuemin={said.least}
      aria-valuemax={1}
      aria-valuenow={said.now}
      aria-valuetext={said.text}
      className="group cursor-move outline-none"
      onFocus={onChoose}
      onKeyDown={press}
    >
      <Dot cx={x * 100} cy={(1 - y) * height} color={color} state={state} />
    </g>
  );
}

/** With a ring around it once it is chosen. */
function Dot({
  color,
  state,
  ...middle
}: Pick<CurveHandleProps, "color" | "state"> & { cx: number; cy: number }) {
  return (
    <>
      <circle
        {...middle}
        r={6}
        fill="none"
        stroke="white"
        strokeWidth={1}
        className={
          state === "chosen"
            ? "opacity-100"
            : "opacity-0 group-focus-visible:opacity-100"
        }
      />
      <circle
        {...middle}
        r={3.5}
        fill={color}
        stroke="black"
        strokeWidth={0.75}
      />
    </>
  );
}
