import type { PointerEvent } from "react";
import type { Point, Slot } from "./graph-layout";
import { NodeAttribute } from "./marks";

/** Less than this is a click with an unsteady hand. */
export const DragDistance = 6;

/** What a pointer does: it is down, moves the view, or carries a step. */
export interface Grab {
  readonly pointer: number;
  readonly start: Point;
  /** The step under it, if that can go elsewhere. */
  readonly id: string | undefined;
  /** Where it was picked up, in the graph. */
  readonly from: Point;
  readonly at: Point;
  readonly does: "nothing" | "pan" | "carry";
  /** Whether it has stayed long enough, without going anywhere. */
  readonly isHeld: boolean;
}

export interface Carried {
  readonly id: string;
  readonly by: Point;
  /** Where it goes if it is let go now. */
  readonly slot: Slot | undefined;
}

export const nodeAt = (target: EventTarget): string | undefined =>
  (target instanceof Element &&
    target.closest(`[${NodeAttribute}]`)?.getAttribute(NodeAttribute)) ||
  undefined;

export const pointerAt = ({ clientX, clientY }: PointerEvent): Point => ({
  ...{ x: clientX, y: clientY },
});

export const distanceOf = ({ start, at }: Pick<Grab, "start" | "at">) =>
  Math.hypot(at.x - start.x, at.y - start.y);

/** A step that is only held, near an edge too, leaves the graph where it is. */
export const isOnItsWay = (grab: Grab) =>
  grab.does === "carry" && distanceOf(grab) >= DragDistance;

/** Asks for the menu of what is there, as a right click does. */
export const askMenu = ({ x, y }: Point) =>
  document.elementFromPoint(x, y)?.dispatchEvent(
    new MouseEvent("contextmenu", {
      ...{ bubbles: true, cancelable: true },
      ...{ clientX: x, clientY: y },
    }),
  );
