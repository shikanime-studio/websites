import type { PointerEvent, ReactNode } from "react";
import type { Touch } from "../../lib/edits/wheel";
import { hueRgb } from "@shikanime-studio/images";
import { useWords } from "../../i18n/messages";
import { directionOf, Hues, pullOf } from "../../lib/edits/wheel";
import { LevelBar } from "./LevelBar";

interface ColorWheelProps {
  label: string;
  /** What is under it: its label, which can be changed. */
  children: ReactNode;
  /** In turns, from 0 to 1. */
  hue: number;
  /** From the middle to the edge. */
  amount: number;
  /** From -1 to 1, for a wheel that has one. */
  level: number | undefined;
  onPull: (hue: number, amount: number) => void;
  onLevel: (level: number) => void;
  /** It was touched, also without a change. */
  onTake: () => void;
}

const touchOf = (event: PointerEvent<HTMLDivElement>): Touch => {
  const { left, top, width, height } =
    event.currentTarget.getBoundingClientRect();
  return {
    across: ((event.clientX - left) / width) * 2 - 1,
    down: ((event.clientY - top) / height) * 2 - 1,
  };
};

/**
 * Pulls the photo towards a hue, and with the bar under it, brighter or darker.
 * The sliders say the same in numbers and are there for the keyboard.
 */
export function ColorWheel({
  label,
  children,
  hue,
  amount,
  level,
  onPull,
  onLevel,
  onTake,
}: ColorWheelProps) {
  const t = useWords();
  const pull = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const to = pullOf(touchOf(event), hue);
    onPull(to.hue, to.amount);
  };
  return (
    <div className="flex min-w-0 flex-col items-center gap-2">
      <div
        role="img"
        aria-label={t("wheel", { name: label })}
        className="relative aspect-square w-full max-w-36 cursor-crosshair touch-none rounded-full"
        style={{ background: Hues }}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          onTake();
          pull(event);
        }}
        onPointerMove={pull}
        onDoubleClick={() => onPull(0, 0)}
      >
        <div className="bg-surface pointer-events-none absolute inset-1 rounded-full opacity-90" />
        <div className="border-border pointer-events-none absolute inset-x-1 top-1/2 border-t" />
        <div className="border-border pointer-events-none absolute inset-y-1 left-1/2 border-l" />
        <Puck amount={amount} hue={hue} />
      </div>
      {level !== undefined && (
        <LevelBar level={level} onChange={onLevel} onTake={onTake} />
      )}
      <span className="text-secondary studio-label w-full min-w-0 text-center text-xs!">
        {children}
      </span>
    </div>
  );
}

const cssOf = (hue: number) =>
  `rgb(${hueRgb(hue)
    .map((v) => v * 255)
    .join(" ")})`;

/** Where the wheel stands now. */
function Puck({ amount, hue }: Pick<ColorWheelProps, "amount" | "hue">) {
  const { x, y } = directionOf(hue);
  return (
    <span
      data-puck
      className="border-primary pointer-events-none absolute h-3 w-3 -translate-1/2 rounded-full border-2"
      style={{
        background: amount > 0 ? cssOf(hue) : undefined,
        left: `${50 + x * amount * 46}%`,
        top: `${50 + y * amount * 46}%`,
      }}
    />
  );
}
