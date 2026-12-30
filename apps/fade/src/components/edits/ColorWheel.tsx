import type { PointerEvent } from "react";
import { chromaAt, hueRgb, hueTowards } from "@shikanime-studio/images";
import { useRef } from "react";

import { useWords } from "../../i18n/messages";

interface ColorWheelProps {
  label: string;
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

const toHundredth = (value: number) => Math.round(value * 100) / 100;

/** Which way a hue lies: as on the vectorscope, with y going down. */
function directionOf(hue: number) {
  const { x, y } = chromaAt(hueRgb(hue));
  const length = Math.hypot(x, y);
  return { x: x / length, y: -y / length };
}

/** All hues around the middle, each where the vectorscope has it. */
const Hues = (() => {
  const stops = Array.from({ length: 49 }, (_, i) => {
    const angle = (i / 48) * 2 * Math.PI;
    // From the top and clockwise, as CSS goes around.
    const color = hueRgb(hueTowards(Math.sin(angle), Math.cos(angle)));
    return `rgb(${color.map((v) => Math.round(v * 255)).join(" ")})`;
  });
  return `conic-gradient(${stops.join(",")})`;
})();

/**
 * Pulls the photo towards a hue, and with the bar under it, brighter or darker.
 * The sliders say the same in numbers and are there for the keyboard.
 */
export function ColorWheel({
  label,
  hue,
  amount,
  level,
  onPull,
  onLevel,
  onTake,
}: ColorWheelProps) {
  const t = useWords();
  const { x, y } = directionOf(hue);

  const pull = (event: PointerEvent<HTMLDivElement>) => {
    const { currentTarget, clientX, clientY } = event;
    if (!currentTarget.hasPointerCapture(event.pointerId)) return;
    const { left, top, width, height } = currentTarget.getBoundingClientRect();
    const across = ((clientX - left) / width) * 2 - 1;
    const down = ((clientY - top) / height) * 2 - 1;
    const reach = toHundredth(Math.min(1, Math.hypot(across, down)));
    onPull(reach > 0 ? toHundredth(hueTowards(across, -down)) : hue, reach);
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
        <span
          data-puck
          className="border-primary pointer-events-none absolute h-3 w-3 -translate-1/2 rounded-full border-2"
          style={{
            background:
              amount > 0
                ? `rgb(${hueRgb(hue)
                    .map((v) => v * 255)
                    .join(" ")})`
                : undefined,
            left: `${50 + x * amount * 46}%`,
            top: `${50 + y * amount * 46}%`,
          }}
        />
      </div>
      {level !== undefined && (
        <LevelBar level={level} onChange={onLevel} onTake={onTake} />
      )}
      <span className="text-secondary studio-label max-w-full text-center wrap-anywhere">
        {label}
      </span>
    </div>
  );
}

/** Drags across for brighter or darker, from wherever it is touched. */
function LevelBar({
  level,
  onChange,
  onTake,
}: {
  level: number;
  onChange: (level: number) => void;
  onTake: () => void;
}) {
  const startRef = useRef({ x: 0, level: 0 });
  return (
    <div
      aria-hidden
      data-level
      className="border-border relative h-4 w-full max-w-36 cursor-ew-resize touch-none border"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        startRef.current = { x: event.clientX, level };
        onTake();
      }}
      onPointerMove={(event) => {
        const { currentTarget, clientX, pointerId } = event;
        if (!currentTarget.hasPointerCapture(pointerId)) return;
        const { x, level: before } = startRef.current;
        const by = ((clientX - x) / currentTarget.clientWidth) * 2;
        onChange(toHundredth(Math.min(1, Math.max(-1, before + by))));
      }}
      onDoubleClick={() => onChange(0)}
    >
      <span
        className="bg-accent-bg absolute inset-y-0"
        style={{
          left: `${50 + Math.min(0, level) * 50}%`,
          width: `${Math.abs(level) * 50}%`,
        }}
      />
      <span className="bg-primary absolute inset-y-0 left-1/2 w-px opacity-50" />
    </div>
  );
}
