import type { MouseEvent, PointerEvent } from "react";
import type { Draggable } from "./useCarrying";
import type { GraphView } from "./useGraphView";
import { useEffect, useRef } from "react";
import { distanceOf, DragDistance, nodeAt, pointerAt } from "./grab";
import { isMovable } from "./graph-drag";
import { useCarrying, useGivingUp } from "./useCarrying";
import { useFingers } from "./useFingers";

/**
 * How long a pointer stays before it picks up a step. Sooner, it moves the whole
 * graph, wherever it started: most of what is in sight is steps. A finger rests
 * for longer than a mouse before it scrolls.
 */
const HoldDelay = { mouse: 200, finger: 450 };

type Pointer = keyof typeof HoldDelay;
const pointerOf = ({ pointerType }: PointerEvent): Pointer =>
  pointerType === "mouse" ? "mouse" : "finger";

/** Tells of a pointer that stays, until it goes on or is let go. */
function useStaying() {
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const forget = () => clearTimeout(timerRef.current);
  useEffect(() => () => clearTimeout(timerRef.current), []);
  const wait = (pointer: Pointer, onStayed: () => void) => {
    timerRef.current = setTimeout(onStayed, HoldDelay[pointer]);
  };
  return { wait, forget };
}

interface Dropping {
  readonly onMove: (id: string, after: string) => void;
  readonly onChoose: (id: string) => void;
}

/** A pointer that picks up the graph, or a step once it stays on that. */
function usePickingUp(view: GraphView, draggable: Draggable) {
  const carrying = useCarrying(view, draggable);
  const { grabRef, start, ready, release } = carrying;
  const { wait, forget } = useStaying();
  const wasDraggedRef = useRef(false);
  const drag = (does: "pan" | "carry") => {
    wasDraggedRef.current = true;
    start(does);
  };
  const letGo = () => {
    forget();
    release();
  };
  useGivingUp(carrying.carried !== null, letGo);

  /** The first step stays where it is, but has a menu too. */
  const hold = (pointer: Pointer) => {
    if (!grabRef.current) return;
    grabRef.current = { ...grabRef.current, isHeld: true };
    const { id } = grabRef.current;
    if (!id) return;
    if (pointer === "mouse") ready(id);
    else drag("carry");
  };
  /** Down on a node, or on what is around them. */
  const pickUp = (event: PointerEvent, node: string | undefined) => {
    const at = pointerAt(event);
    const { graph, isFixed } = draggable;
    const id = node && isMovable(graph, node, isFixed) ? node : undefined;
    wasDraggedRef.current = false;
    grabRef.current = {
      ...{ pointer: event.pointerId, start: at, at },
      ...{ id, from: view.pointOf(at), does: "nothing", isHeld: false },
    };
  };
  const waitOn = (pointer: Pointer) => wait(pointer, () => hold(pointer));
  return { ...carrying, wasDraggedRef, drag, letGo, pickUp, waitOn, forget };
}

/** What a pointer that is down does as it moves. */
function moveWith(
  event: PointerEvent,
  picked: ReturnType<typeof usePickingUp>,
) {
  const { grabRef, carry, pan, forget, drag } = picked;
  const grab = grabRef.current;
  if (grab?.pointer !== event.pointerId) return;
  const at = pointerAt(event);
  const far = distanceOf({ ...grab, at });
  const isHeld = grab.isHeld && far < DragDistance;
  grabRef.current = { ...grab, at, isHeld };
  if (grab.does === "carry") carry();
  if (grab.does === "pan") pan();
  if (grab.does !== "nothing" || far < DragDistance) return;
  forget();
  // The browser scrolls by finger.
  if (pointerOf(event) === "mouse")
    drag(grab.id && grab.isHeld ? "carry" : "pan");
}

/**
 * Moves the graph, and a step to another place in it once the pointer has stayed
 * on that. A finger that picks up a step and lets it go there asks for its menu.
 */
export function useGraphDrag(
  view: GraphView,
  draggable: Draggable,
  { onMove, onChoose }: Dropping,
) {
  const picked = usePickingUp(view, draggable);
  const { carried, grabRef, carriedNow, wasDraggedRef, letGo } = picked;
  const { heldAtRef, isGliding } = useFingers(view.viewRef, grabRef, () => {
    wasDraggedRef.current = false;
  });

  const handlers = {
    onPointerDown: (event: PointerEvent) => {
      if (event.button !== 0 || grabRef.current) return;
      const node = nodeAt(event.target);
      const pointer = pointerOf(event);
      picked.pickUp(event, node);
      const isStopping = pointer === "finger" && isGliding(event.timeStamp);
      if (node && !isStopping) picked.waitOn(pointer);
    },
    onPointerMove: (event: PointerEvent) => moveWith(event, picked),
    onPointerUp: (event: PointerEvent) => {
      if (grabRef.current?.pointer !== event.pointerId) return;
      const { isHeld, at } = grabRef.current;
      const dropped = isHeld ? null : carriedNow();
      if (dropped?.slot) onMove(dropped.id, dropped.slot.after);
      if (dropped) onChoose(dropped.id);
      letGo();
      heldAtRef.current = isHeld && pointerOf(event) === "finger" ? at : null;
    },
    // The browser takes over a finger that scrolls.
    onPointerCancel: (event: PointerEvent) => {
      if (grabRef.current?.pointer !== event.pointerId) return;
      view.moved();
      letGo();
    },
    onWheel: view.moved,
    /** The browser takes the end of a drag for a click as well. */
    onClickCapture: (event: MouseEvent) => {
      if (wasDraggedRef.current) event.stopPropagation();
      wasDraggedRef.current = false;
    },
    // The menu of the browser comes up while a finger stays.
    onContextMenu: (event: MouseEvent) => {
      if (grabRef.current) event.preventDefault();
    },
  };
  return { carried, handlers };
}
