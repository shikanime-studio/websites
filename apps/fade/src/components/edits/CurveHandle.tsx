import type { KeyboardEvent } from "react";
import type { Place, TonePoint } from "../../lib/edits/tone-points";
import { useAmount } from "../../i18n/amounts";
import { useWords } from "../../i18n/messages";

interface CurveHandleProps {
  point: TonePoint;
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
  point,
  number,
  count,
  color,
  state,
  onChoose,
  onMove,
  onRemove,
}: CurveHandleProps) {
  const t = useWords();
  const amount = useAmount();
  const { slot, x, y } = point;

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
      aria-label={t("curve.point", { number, count })}
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={Math.round(y * 100) / 100}
      aria-valuetext={t("curve.at", { from: amount(x), to: amount(y) })}
      className="group cursor-move outline-none"
      onFocus={onChoose}
      onKeyDown={press}
    >
      <circle
        cx={x * 100}
        cy={(1 - y) * 100}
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
        cx={x * 100}
        cy={(1 - y) * 100}
        r={3.5}
        fill={color}
        stroke="black"
        strokeWidth={0.75}
      />
    </g>
  );
}
