import type { ShapeView } from "../../lib/masks/shape-view";
import type { Pull } from "../../lib/masks/shapes";
import type { Point } from "../../lib/photos/zoom";
import { useShapePull } from "../../hooks/masks/useShapePull";
import { onScreen } from "../../lib/masks/shape-view";
import { lineThrough } from "../../lib/retouch/marks";

/** What takes the pointer is wider than what shows. */
const Room = 20;

interface ShapeLineProps {
  part: string;
  view: ShapeView;
  /** Of the photo. */
  places: readonly Point[];
  /** Whether it says where the mask fades, and not where it is. */
  isFaint?: boolean;
  onHold: () => (pull: Pull) => void;
}

/** A line of a shape over the photo, to pull at. */
export function ShapeLine({
  part,
  view,
  places,
  isFaint = false,
  onHold,
}: ShapeLineProps) {
  const pull = useShapePull(view, onHold);
  const d = lineThrough(places.map((at) => onScreen(view, at)));
  return (
    <>
      <path
        d={d}
        strokeWidth={1.5}
        strokeDasharray={isFaint ? "4 4" : undefined}
        vectorEffect="non-scaling-stroke"
      />
      <path
        {...pull}
        d={d}
        data-part={part}
        className="cursor-move"
        stroke="transparent"
        strokeWidth={Room}
        vectorEffect="non-scaling-stroke"
        pointerEvents="stroke"
      />
    </>
  );
}
