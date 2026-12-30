import type { ShapeView } from "../../lib/masks/shape-view";
import type { Pull } from "../../lib/masks/shapes";
import type { Point } from "../../lib/photos/zoom";
import { useShapePull } from "../../hooks/masks/useShapePull";

/** Radii in pixels of the page: room for a finger, and what shows of it. */
const Room = 18;
const Size = 5.5;

interface ShapeDotProps {
  part: string;
  view: ShapeView;
  /** In pixels of the screen. */
  at: Point;
  onHold: () => (pull: Pull) => void;
}

/** A place to hold a shape at. It is as large however close the photo is. */
export function ShapeDot({ part, view, at, onHold }: ShapeDotProps) {
  const pull = useShapePull(view, onHold);
  const { ratio } = view;
  const middle = { cx: at.x, cy: at.y };
  return (
    <>
      <circle {...middle} r={Size * ratio} fill="white" stroke="none" />
      <circle
        {...middle}
        {...pull}
        r={Room * ratio}
        data-part={part}
        className={part === "turn" ? "cursor-grab" : "cursor-move"}
        stroke="none"
        pointerEvents="all"
      />
    </>
  );
}
