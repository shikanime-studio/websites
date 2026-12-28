import type { KeyboardEvent, PointerEvent } from "react";
import type { Point } from "../../lib/photos/zoom";
import { useAtomSet } from "@effect/atom-react";
import { useRef } from "react";
import { retouchActionAtom } from "../../lib/retouch/retouch-atoms";

export interface MarkEnd {
  /** Which spot, by its place in the list. */
  readonly index: number;
  /** What is healed, or where its cover comes from. */
  readonly end: "spot" | "source";
}

/** Handlers for a mark that is dragged, chosen, or taken away with a key. */
export function useDragMark({ index, end }: MarkEnd, first: Point) {
  const retouch = useAtomSet(retouchActionAtom);
  /** From the first place of the mark to where it was picked up. */
  const gripRef = useRef<Point>(null);
  /** Where a pointer is, in pixels of the screen from the photo's corner. */
  const placeIn = (event: PointerEvent<SVGElement>) => {
    const svg = event.currentTarget.ownerSVGElement!;
    const { left, top, width, height } = svg.getBoundingClientRect();
    const across = (event.clientX - left) / width;
    const down = (event.clientY - top) / height;
    const { width: wide, height: high } = svg.viewBox.baseVal;
    return { x: across * wide, y: down * high, wide, high };
  };

  return {
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        retouch({ _tag: "select", index });
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        retouch({ _tag: "remove", index });
      }
    },
    onPointerDown: (event: PointerEvent<SVGElement>) => {
      // The photo below would get another spot.
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      retouch({ _tag: "select", index });
      const at = placeIn(event);
      gripRef.current = { x: at.x - first.x, y: at.y - first.y };
    },
    onPointerMove: (event: PointerEvent<SVGElement>) => {
      const grip = gripRef.current;
      if (!grip) return;
      const { x, y, wide, high } = placeIn(event);
      const to = { x: (x - grip.x) / wide, y: (y - grip.y) / high };
      retouch({ _tag: "move", end, to });
    },
    onLostPointerCapture: () => {
      gripRef.current = null;
    },
  };
}
