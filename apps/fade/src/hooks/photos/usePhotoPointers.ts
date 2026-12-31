import type { PointerEvent } from "react";
import type { OnPage } from "../../lib/photos/gestures";
import type { Point } from "../../lib/photos/zoom";
import type { Stroke, Tool } from "./usePhotoTool";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useRef } from "react";
import {
  dragOf,
  hasSlipped,
  placesIn,
  pointIn,
} from "../../lib/photos/gestures";
import { photoToolAtom } from "../../lib/photos/tool-atom";
import { zoomActionAtom } from "../../lib/photos/zoom-atoms";

/**
 * One pointer uses the tool in hand, or moves the photo where the tool does
 * nothing with it. Two pinch the photo. A finger leaves one that shows whole
 * where it is, as it sweeps to the next, unless the hand is in use.
 */
export function usePhotoPointers(tool: Tool) {
  const zoom = useAtomSet(zoomActionAtom);
  const hasHand = useAtomValue(photoToolAtom) === "hand";
  const strokeRef = useRef<Stroke>(null);
  const pointersRef = useRef(new Map<number, Point>());
  /** Where a pointer came down that may still be a click. */
  const clickRef = useRef<OnPage>(null);
  const forget = ({ pointerId }: PointerEvent) => {
    pointersRef.current.delete(pointerId);
    strokeRef.current = null;
  };

  return {
    onPointerDown: (event: PointerEvent) => {
      if (event.button !== 0) return;
      const { currentTarget, nativeEvent, pointerId } = event;
      const pointers = pointersRef.current;
      currentTarget.setPointerCapture(pointerId);
      pointers.set(pointerId, pointIn(currentTarget, event));
      const { clientX, clientY } = event;
      clickRef.current = pointers.size === 1 ? { clientX, clientY } : null;
      strokeRef.current?.pinch?.();
      const [start] = placesIn(currentTarget, nativeEvent);
      strokeRef.current = pointers.size === 1 ? tool(event, start!) : null;
    },
    onPointerMove: (event: PointerEvent) => {
      const { currentTarget, nativeEvent, pointerId } = event;
      const pointers = pointersRef.current;
      if (!pointers.has(pointerId)) return;
      const move = strokeRef.current?.move;
      if (move) {
        move(event, placesIn(currentTarget, nativeEvent));
        return;
      }
      const from = clickRef.current;
      if (from && !hasSlipped(from, event)) return;
      clickRef.current = null;
      const before = [...pointers.values()];
      pointers.set(pointerId, pointIn(currentTarget, event));
      dragOf(
        hasHand || event.pointerType !== "touch",
        ...([before, [...pointers.values()]] as const),
      ).forEach(zoom);
    },
    onPointerUp: (event: PointerEvent) => {
      strokeRef.current?.end?.(event);
      forget(event);
    },
    onLostPointerCapture: (event: PointerEvent) => {
      strokeRef.current?.lose?.();
      forget(event);
    },
  };
}
