import type { PointsControl } from "@shikanime-studio/images";
import type { MouseEvent, PointerEvent } from "react";
import type { Changes, Place } from "../../lib/edits/tone-points";
import { useRef } from "react";
import {
  addPoint,
  movePoint,
  nearestPoint,
  tonePoints,
} from "../../lib/edits/tone-points";

interface CurveDrag {
  control: PointsControl;
  values: Readonly<Record<string, number>>;
  onSet: (changes: Changes) => void;
  onChoose: (slot: number | null) => void;
  onRemove: (slot: number) => void;
}

/** How far from a point it can still be taken hold of, in pixels. */
const Reach = { mouse: 14, touch: 26 };

/** Where in the plot this is, whose margin is 4 of its 108 on each side. */
function placeOf({ currentTarget, clientX, clientY }: MouseEvent): Place {
  const box = currentTarget.getBoundingClientRect();
  const share = (at: number, size: number) => ((at / size) * 108 - 4) / 100;
  return {
    x: share(clientX - box.left, box.width),
    y: 1 - share(clientY - box.top, box.height),
  };
}

/** The same in parts of the plot, for this pointer or finger. */
const reachOf = (event: MouseEvent, kind: keyof typeof Reach) =>
  (Reach[kind] / event.currentTarget.getBoundingClientRect().width) * 1.08;

/**
 * Pulling at a tone curve: at a point that is there, or anywhere else at a new
 * one. It moves as far as the pointer does, so it is not lost under a finger.
 */
export function useCurveDrag({
  control,
  values,
  onSet,
  onChoose,
  onRemove,
}: CurveDrag) {
  const heldRef = useRef<{ slot: number; from: Place; at: Place }>(null);
  const points = tonePoints(control, values);

  const take = (event: PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const at = placeOf(event);
    const kind = event.pointerType === "touch" ? "touch" : "mouse";
    const near = nearestPoint(points, at, reachOf(event, kind));
    const added = near ? null : addPoint(control, values, at.x);
    const slot = near?.slot ?? added?.slot;
    if (slot === undefined) return onChoose(null);
    if (added) onSet(added.changes);
    const from = near ?? {
      ...{
        x: at.x,
        y: tonePoints(control, { ...values, ...added!.changes }).find(
          (point) => point.slot === slot,
        )!.y,
      },
    };
    heldRef.current = { slot, from, at };
    onChoose(slot);
  };

  const pull = (event: PointerEvent<SVGSVGElement>) => {
    const held = heldRef.current;
    if (!held) return;
    const { slot, from, at } = held;
    const { x, y } = placeOf(event);
    const to = { x: from.x + x - at.x, y: from.y + y - at.y };
    onSet(movePoint(control, values, slot, to));
  };

  const letGo = () => {
    heldRef.current = null;
  };

  return {
    onPointerDown: take,
    onPointerMove: pull,
    onPointerUp: letGo,
    onPointerCancel: letGo,
    onDoubleClick: (event: MouseEvent<SVGSVGElement>) => {
      const point = nearestPoint(
        points,
        placeOf(event),
        reachOf(event, "mouse"),
      );
      if (point) onRemove(point.slot);
    },
  };
}
