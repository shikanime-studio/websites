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

/** What the pointers on the photo are at. */
interface Presses {
  stroke: Stroke | null;
  readonly pointers: Map<number, Point>;
  /** Where a pointer came down that may still be a click. */
  click: OnPage | null;
}

function press(presses: Presses, tool: Tool, event: PointerEvent) {
  const { currentTarget, nativeEvent, pointerId, clientX, clientY } = event;
  const { pointers } = presses;
  currentTarget.setPointerCapture(pointerId);
  pointers.set(pointerId, pointIn(currentTarget, event));
  presses.click = pointers.size === 1 ? { clientX, clientY } : null;
  presses.stroke?.pinch?.();
  const [start] = placesIn(currentTarget, nativeEvent);
  presses.stroke = pointers.size === 1 ? tool(event, start!) : null;
}

/** How the photo moves with a pointer, unless the tool in hand uses it. */
function moveWith(presses: Presses, hasHand: boolean, event: PointerEvent) {
  const { currentTarget, nativeEvent, pointerId, pointerType } = event;
  const { pointers, click } = presses;
  if (!pointers.has(pointerId)) return [];
  const move = presses.stroke?.move;
  if (move) {
    move(event, placesIn(currentTarget, nativeEvent));
    return [];
  }
  if (click && !hasSlipped(click, event)) return [];
  presses.click = null;
  const before = [...pointers.values()];
  pointers.set(pointerId, pointIn(currentTarget, event));
  const isFree = hasHand || pointerType !== "touch";
  return dragOf(isFree, before, [...pointers.values()]);
}

function forget(presses: Presses, { pointerId }: PointerEvent) {
  presses.pointers.delete(pointerId);
  presses.stroke = null;
}

/**
 * One pointer uses the tool in hand, or moves the photo where the tool does
 * nothing with it. Two pinch the photo. A finger leaves one that shows whole
 * where it is, as it sweeps to the next, unless the hand is in use.
 */
export function usePhotoPointers(tool: Tool) {
  const zoom = useAtomSet(zoomActionAtom);
  const hasHand = useAtomValue(photoToolAtom) === "hand";
  const pressesRef = useRef<Presses>({
    ...{ stroke: null, pointers: new Map(), click: null },
  });
  return {
    onPointerDown: (event: PointerEvent) => {
      if (event.button === 0) press(pressesRef.current, tool, event);
    },
    onPointerMove: (event: PointerEvent) => {
      moveWith(pressesRef.current, hasHand, event).forEach(zoom);
    },
    onPointerUp: (event: PointerEvent) => {
      pressesRef.current.stroke?.end?.(event);
      forget(pressesRef.current, event);
    },
    onLostPointerCapture: (event: PointerEvent) => {
      pressesRef.current.stroke?.lose?.();
      forget(pressesRef.current, event);
    },
  };
}
