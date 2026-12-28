import type { MarkEnd } from "../../hooks/retouch/useDragMark";
import type { Point } from "../../lib/photos/zoom";
import { useDragMark } from "../../hooks/retouch/useDragMark";
import { lineThrough, roundLine } from "../../lib/retouch/marks";

interface SpotMarkProps extends MarkEnd {
  label: string;
  isSelected: boolean;
  /** Where it was painted; a single place is a circle. */
  places: readonly Point[];
  radius: number;
}

/** What a spot covers, or its source, to drag. */
export function SpotMark({
  label,
  index,
  end,
  isSelected,
  places,
  radius,
}: SpotMarkProps) {
  const [first] = places;
  const drag = useDragMark({ index, end }, first!);
  const props = {
    role: "button",
    "aria-label": label,
    "aria-pressed": isSelected,
    tabIndex: 0,
    ...drag,
  };

  if (places.length > 1) {
    return (
      <path
        {...props}
        {...roundLine}
        d={lineThrough(places)}
        className="cursor-move"
        style={{
          pointerEvents: "stroke",
          // Tells it from what is as pale as it is.
          filter: "drop-shadow(0 0 1px black)",
        }}
        strokeWidth={2 * radius}
        strokeOpacity={end === "source" ? 0.15 : isSelected ? 0.4 : 0.25}
      />
    );
  }
  return (
    <circle
      {...props}
      cx={first!.x}
      cy={first!.y}
      r={radius}
      className="pointer-events-auto cursor-move"
      strokeWidth={isSelected ? 2 : 1}
      strokeDasharray={end === "source" ? "4 3" : undefined}
      vectorEffect="non-scaling-stroke"
    />
  );
}
