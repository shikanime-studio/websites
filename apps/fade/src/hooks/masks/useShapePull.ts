import type { PointerEvent } from "react";
import type { ShapeView } from "../../lib/masks/shape-view";
import type { Pull } from "../../lib/masks/shapes";
import type { Point } from "../../lib/photos/zoom";
import { useRef } from "react";
import { photoPlaceOf } from "../../lib/masks/brush";

/** Where in the photo a pointer is, over a drawing as large as its frame. */
function placeUnder(
  event: PointerEvent<SVGElement>,
  { framing }: ShapeView,
): Point {
  const svg = event.currentTarget.ownerSVGElement!;
  const { left, top, width, height } = svg.getBoundingClientRect();
  return photoPlaceOf(framing, {
    x: (event.clientX - left) / width,
    y: (event.clientY - top) / height,
  });
}

/**
 * Handlers for a part of a shape that is pulled at. Each move is told from
 * where the part was taken, so that nothing is lost at a limit: `begin` answers
 * with what to do with it.
 */
export function useShapePull(
  view: ShapeView,
  begin: () => (pull: Pull) => void,
) {
  const heldRef = useRef<{ from: Point; pull: (pull: Pull) => void }>(null);
  return {
    onPointerDown: (event: PointerEvent<SVGElement>) => {
      if (event.button !== 0) return;
      // The photo below would move.
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      heldRef.current = { from: placeUnder(event, view), pull: begin() };
    },
    onPointerMove: (event: PointerEvent<SVGElement>) => {
      const held = heldRef.current;
      if (!held) return;
      const to = placeUnder(event, view);
      held.pull({ from: held.from, to, aspect: view.aspect });
    },
    onLostPointerCapture: () => {
      heldRef.current = null;
    },
  };
}
