import type { MouseEvent, PointerEvent } from "react";
import type { Graph } from "../../lib/edits/edit-graph";
import type {
  GraphLayout,
  Metrics,
  Point,
  Slot,
} from "../../lib/edits/graph-layout";
import type { useGraphView } from "./useGraphView";
import { useAtomSet } from "@effect/atom-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { editActionAtom } from "../../lib/edits/edits-atoms";
import { isMovable, scrollAt, slotAt } from "../../lib/edits/graph-drag";

/** Marks a step of the graph with its id. */
export const NodeAttribute = "data-graph-node";

/** Less than this is a click with an unsteady hand. */
const DragDistance = 6;
/** How long a finger stays before it picks up a step. Sooner, and it scrolls. */
const HoldDelay = 300;

/** What a pointer does: it is down, moves the view, or carries a step. */
interface Grab {
  readonly pointer: number;
  readonly start: Point;
  /** The step under it, if that can go elsewhere. */
  readonly id: string | undefined;
  /** Where it was picked up, in the graph. */
  readonly from: Point;
  readonly at: Point;
  readonly does: "nothing" | "pan" | "carry";
}

export interface Carried {
  readonly id: string;
  readonly by: Point;
  /** Where it goes if it is let go now. */
  readonly slot: Slot | undefined;
}

const nodeAt = ({ target }: PointerEvent): string | undefined =>
  (target instanceof Element &&
    target.closest(`[${NodeAttribute}]`)?.getAttribute(NodeAttribute)) ||
  undefined;

/** Moves the graph by its background, and its steps to other places in it. */
export function useGraphDrag(
  graphView: ReturnType<typeof useGraphView>,
  layout: GraphLayout,
  metrics: Metrics,
  graph: Graph,
) {
  const { viewRef, graphRef, pointOf, moved } = graphView;
  const dispatch = useAtomSet(editActionAtom);
  const [carried, setCarried] = useState<Carried | null>(null);
  const grabRef = useRef<Grab | null>(null);
  const holdRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const wasDraggedRef = useRef(false);

  /** As the pointer is now, which can be ahead of what is drawn. */
  const carriedNow = (): Carried | null => {
    const grab = grabRef.current;
    if (grab?.does !== "carry" || !grab.id) return null;
    const { id, from } = grab;
    const at = pointOf(grab.at);
    const slot = slotAt(layout, metrics, graph, id, at);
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
    wasDraggedRef.current = true;
    viewRef.current?.setPointerCapture(grabRef.current.pointer);
    if (does === "carry") return carry();
    moved();
    pan();
  };
  const release = () => {
    clearTimeout(holdRef.current);
    grabRef.current = null;
    setCarried(null);
  };
  useEffect(() => () => clearTimeout(holdRef.current), []);
  useHotkey("Escape", release, {
    enabled: carried !== null,
    conflictBehavior: "allow",
  });

  /** Close to an edge, what is past it comes into sight. */
  const scroll = useEffectEvent(() => {
    const [view, all, at] = [
      viewRef.current?.getBoundingClientRect(),
      graphRef.current?.getBoundingClientRect(),
      grabRef.current?.at,
    ];
    if (!view || !all || !at) return;
    // With room for the line that shows where the step goes.
    const left = scrollAt(at.x - view.left, view.width, {
      start: all.left - view.left - metrics.gap.x,
      end: all.right - view.left + metrics.gap.x,
    });
    const top = scrollAt(at.y - view.top, view.height, {
      start: all.top - view.top,
      end: all.bottom - view.top,
    });
    if (left === 0 && top === 0) return;
    viewRef.current?.scrollBy({ left, top, behavior: "instant" });
    carry();
  });
  const isCarrying = carried !== null;
  useEffect(() => {
    if (!isCarrying) return;
    let frame = requestAnimationFrame(function next() {
      scroll();
      frame = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(frame);
  }, [isCarrying]);

  // A finger that carries a step does not scroll. React can't refuse that.
  useEffect(() => {
    const element = viewRef.current;
    const refuse = (event: TouchEvent) => {
      if (grabRef.current?.does === "carry") event.preventDefault();
    };
    element?.addEventListener("touchmove", refuse, { passive: false });
    return () => element?.removeEventListener("touchmove", refuse);
  }, [viewRef]);

  const handlers = {
    onPointerDown: (event: PointerEvent) => {
      if (event.button !== 0 || grabRef.current) return;
      wasDraggedRef.current = false;
      const at = { x: event.clientX, y: event.clientY };
      const node = nodeAt(event);
      const id = node && isMovable(graph, node) ? node : undefined;
      grabRef.current = {
        ...{ pointer: event.pointerId, start: at, at },
        ...{ id, from: pointOf(at), does: "nothing" },
      };
      if (event.pointerType === "mouse" || !id) return;
      holdRef.current = setTimeout(start, HoldDelay, "carry");
    },
    onPointerMove: (event: PointerEvent) => {
      const grab = grabRef.current;
      if (grab?.pointer !== event.pointerId) return;
      const at = { x: event.clientX, y: event.clientY };
      grabRef.current = { ...grab, at };
      const far = Math.hypot(at.x - grab.start.x, at.y - grab.start.y);
      if (grab.does === "carry") carry();
      if (grab.does === "pan") pan();
      if (grab.does !== "nothing" || far < DragDistance) return;
      if (event.pointerType === "mouse") start(grab.id ? "carry" : "pan");
      else clearTimeout(holdRef.current);
    },
    onPointerUp: (event: PointerEvent) => {
      if (grabRef.current?.pointer !== event.pointerId) return;
      const dropped = carriedNow();
      if (dropped) {
        const { id, slot } = dropped;
        if (slot) dispatch({ _tag: "moveStep", id, after: slot.after });
        dispatch({ _tag: "select", id });
      }
      release();
    },
    // The browser takes over a finger that scrolls.
    onPointerCancel: (event: PointerEvent) => {
      if (grabRef.current?.pointer !== event.pointerId) return;
      moved();
      release();
    },
    onWheel: moved,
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
