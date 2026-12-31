import type { Carried, Grab } from "./grab";
import type { Rules } from "./graph-drag";
import type { GraphLayout } from "./graph-layout";
import type { Graph } from "./places";
import type { GraphView } from "./useGraphView";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { isOnItsWay } from "./grab";
import { scrollAt, slotAt } from "./graph-drag";

export interface Draggable extends Rules {
  readonly graph: Graph;
  readonly layout: GraphLayout;
}

/** Close to an edge, what is past it comes into sight. */
function useEdgeScroll(
  { viewRef, graphRef }: GraphView,
  isCarrying: boolean,
  /** The pointer that carries a step, once that is on its way. */
  carrier: () => Grab | null,
  { gap }: Rules["metrics"],
  onScrolled: () => void,
) {
  const scroll = useEffectEvent(() => {
    const view = viewRef.current?.getBoundingClientRect();
    const all = graphRef.current?.getBoundingClientRect();
    const at = carrier()?.at;
    if (!view || !all || !at) return;
    // With room for the line that shows where the step goes.
    const left = scrollAt(at.x - view.left, view.width, {
      start: all.left - view.left - gap.x,
      end: all.right - view.left + gap.x,
    });
    const top = scrollAt(at.y - view.top, view.height, {
      start: all.top - view.top,
      end: all.bottom - view.top,
    });
    if (left === 0 && top === 0) return;
    viewRef.current?.scrollBy({ left, top, behavior: "instant" });
    onScrolled();
  });
  useEffect(() => {
    if (!isCarrying) return;
    let frame = requestAnimationFrame(function next() {
      scroll();
      frame = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(frame);
  }, [isCarrying]);
}

/** What a pointer that is down does to the graph: moves it, or one step. */
export function useCarrying(view: GraphView, draggable: Draggable) {
  const { viewRef, pointOf, moved } = view;
  const { graph, layout, metrics } = draggable;
  const [carried, setCarried] = useState<Carried | null>(null);
  const grabRef = useRef<Grab | null>(null);

  /** As the pointer is now, which can be ahead of what is drawn. */
  const carriedNow = (): Carried | null => {
    const grab = grabRef.current;
    if (grab?.does !== "carry" || !grab.id) return null;
    const { id, from } = grab;
    const at = pointOf(grab.at);
    const slot = slotAt(layout, draggable, graph, id, at);
    return { id, by: { x: at.x - from.x, y: at.y - from.y }, slot };
  };
  const carry = () => setCarried(carriedNow());
  /** The point that was picked up stays under the pointer. */
  const pan = () => {
    const grab = grabRef.current;
    if (!grab) return;
    const at = pointOf(grab.at);
    const [left, top] = [grab.from.x - at.x, grab.from.y - at.y];
    viewRef.current?.scrollBy({ left, top, behavior: "instant" });
  };
  const start = (does: "pan" | "carry") => {
    if (!grabRef.current) return;
    grabRef.current = { ...grabRef.current, does };
    viewRef.current?.setPointerCapture(grabRef.current.pointer);
    if (does === "carry") return carry();
    moved();
    pan();
  };
  /** It can still become a click, and only shows that it is ready. */
  const ready = (id: string) =>
    setCarried({ id, by: { x: 0, y: 0 }, slot: undefined });
  const release = () => {
    grabRef.current = null;
    setCarried(null);
  };
  const carrier = () =>
    grabRef.current && isOnItsWay(grabRef.current) ? grabRef.current : null;
  useEdgeScroll(view, carried !== null, carrier, metrics, carry);
  return { carried, grabRef, carriedNow, carry, pan, start, ready, release };
}

/** Escape leaves everything as it was. */
export const useGivingUp = (isCarrying: boolean, giveUp: () => void) =>
  useHotkey("Escape", giveUp, {
    enabled: isCarrying,
    conflictBehavior: "allow",
  });
