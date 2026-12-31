import { useRef } from "react";
import { toHundredth } from "../../lib/edits/wheel";

/** Drags across for brighter or darker, from wherever it is touched. */
export function LevelBar({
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
