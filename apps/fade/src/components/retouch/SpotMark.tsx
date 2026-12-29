import type { MarkEnd } from "../../hooks/retouch/useDragMark";
import type { Point } from "../../lib/photos/zoom";
import { useDragMark } from "../../hooks/retouch/useDragMark";
import { lineThrough, roundLine } from "../../lib/retouch/marks";

interface SpotMarkProps extends MarkEnd {
  label: string;
  isSelected: boolean;
  /** It can be chosen, but not moved. */
  isFixed?: boolean;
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
  isFixed = false,
  places,
  radius,
}: SpotMarkProps) {
  const [first] = places;
  const drag = useDragMark({ index, end }, first!);
  // Whether something is really gone has to show under its mark.
  const isFaint = isFixed || end === "source";
  const cursor = isFixed ? "cursor-pointer" : "cursor-move";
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
        className={cursor}
        style={{
          pointerEvents: "stroke",
          // Tells it from what is as pale as it is.
          filter: "drop-shadow(0 0 1px black)",
        }}
        strokeWidth={2 * radius}
        strokeOpacity={isFaint ? 0.15 : isSelected ? 0.4 : 0.25}
      />
    );
  }
  return (
    <circle
      {...props}
      cx={first!.x}
      cy={first!.y}
      r={radius}
      className={`pointer-events-auto ${cursor}`}
      strokeWidth={isSelected ? 2 : 1}
      strokeDasharray={end === "source" ? "4 3" : undefined}
      vectorEffect="non-scaling-stroke"
    />
  );
}
