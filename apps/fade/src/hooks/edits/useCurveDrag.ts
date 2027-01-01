import type { MouseEvent, PointerEvent } from "react";
import type { Changes, Place, PlotCurve } from "../../lib/edits/plot-points";
import { useRef } from "react";
import { nearestPoint } from "../../lib/edits/plot-points";

interface CurveDrag {
  curve: PlotCurve;
  /** How high the plot is, when it is 100 wide. */
  height: number;
  onSet: (changes: Changes) => void;
  onChoose: (slot: number | null) => void;
  /** It was pressed twice. */
  onPutBack: (slot: number) => void;
}

interface Held {
  readonly slot: number;
  readonly from: Place;
  readonly at: Place;
  /** `upright` until it was pulled across far enough. */
  holds: "upright" | "freely";
}

/** How far from a point it can still be taken hold of, in pixels. */
const Reach = { mouse: 9, touch: 26 };

/** Where in the plot this is, which has a margin of 4 on each side. */
const placeOf = (
  { currentTarget, clientX, clientY }: MouseEvent,
  height: number,
): Place => {
  const box = currentTarget.getBoundingClientRect();
  const scale = 108 / box.width;
  return {
    x: ((clientX - box.left) * scale - 4) / 100,
    y: 1 - ((clientY - box.top) * scale - 4) / height,
  };
};

/**
 * How far a point that was there from the start is pulled before it moves across
 * the plot. Most only want to raise or lower it.
 */
const Across = 0.02;

/** The point under this pointer or finger. */
const pointAt = (
  event: MouseEvent,
  { curve, height }: Pick<CurveDrag, "curve" | "height">,
  kind: keyof typeof Reach,
) => {
  const { width } = event.currentTarget.getBoundingClientRect();
  const reach = (Reach[kind] / width) * 1.08;
  const place = placeOf(event, height);
  return nearestPoint(curve.points, place, reach, height / 100);
};

/**
 * Pulling at a curve: at a point that is there, or anywhere else at a new one.
 * It moves as far as the pointer does, so it is not lost under a finger.
 */
export function useCurveDrag({
  curve,
  height,
  onSet,
  onChoose,
  onPutBack,
}: CurveDrag) {
  const heldRef = useRef<Held>(null);

  const take = (event: PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const at = placeOf(event, height);
    const kind = event.pointerType === "touch" ? "touch" : "mouse";
    const near = pointAt(event, { curve, height }, kind);
    const added = near ? null : curve.add(at.x);
    const held = near ?? added;
    if (added) onSet(added.changes);
    if (held) {
      const holds = near?.kind === "fixed" ? "upright" : "freely";
      heldRef.current = { slot: held.slot, from: held, at, holds };
    }
    onChoose(held?.slot ?? null);
  };

  const pull = (event: PointerEvent<SVGSVGElement>) => {
    const held = heldRef.current;
    if (!held) return;
    const { slot, from, at } = held;
    const { x, y } = placeOf(event, height);
    if (Math.abs(x - at.x) > Across) held.holds = "freely";
    const across = held.holds === "freely" ? x - at.x : 0;
    onSet(curve.move(slot, { x: from.x + across, y: from.y + y - at.y }));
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
      const point = pointAt(event, { curve, height }, "mouse");
      if (point) onPutBack(point.slot);
    },
  };
}
