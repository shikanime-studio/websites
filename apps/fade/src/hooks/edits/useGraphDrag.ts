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
/**
 * How long a pointer stays before it picks up a step. Sooner, it moves the whole
 * graph, wherever it started: most of what is in sight is steps. A finger rests
 * for longer than a mouse before it scrolls.
 */
const HoldDelay = { mouse: 200, finger: 450 };
/** A finger that comes this soon after the graph moved is to stop it. */
const GlideTime = 150;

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
  /** Whether it has stayed long enough, without going anywhere. */
  readonly isHeld: boolean;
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

/** Asks for the menu of what is there, as a right click does. */
const askMenu = ({ x, y }: Point) =>
  document.elementFromPoint(x, y)?.dispatchEvent(
    new MouseEvent("contextmenu", {
      ...{ bubbles: true, cancelable: true },
      ...{ clientX: x, clientY: y },
    }),
  );

const distanceOf = ({ start, at }: Grab) =>
  Math.hypot(at.x - start.x, at.y - start.y);

/** A step that is only held, near an edge too, leaves the graph where it is. */
const isOnItsWay = (grab: Grab) =>
  grab.does === "carry" && distanceOf(grab) >= DragDistance;

/**
 * Moves the graph, and a step to another place in it once the pointer has stayed
 * on that. A finger that picks up a step and lets it go there asks for its menu.
 */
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
  /** Where a finger stayed and lifted, until its menu is asked for. */
  const heldAtRef = useRef<Point | null>(null);
  const scrolledAtRef = useRef(Number.NEGATIVE_INFINITY);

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
  /** The first step stays where it is, but has a menu too. */
  const hold = (isMouse: boolean) => {
    if (!grabRef.current) return;
    grabRef.current = { ...grabRef.current, isHeld: true };
    const { id } = grabRef.current;
    if (!id) return;
    // It can still become a click, and only shows that it is ready.
    if (isMouse) setCarried({ id, by: { x: 0, y: 0 }, slot: undefined });
    else start("carry");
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
    const grab = grabRef.current;
    const [view, all] = [
      viewRef.current?.getBoundingClientRect(),
      graphRef.current?.getBoundingClientRect(),
    ];
    if (!view || !all || !grab || !isOnItsWay(grab)) return;
    const { at } = grab;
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
    // Nor is it a tap, which would close the menu again.
    const lift = (event: TouchEvent) => {
      const at = heldAtRef.current;
      if (!at) return;
      heldAtRef.current = null;
      wasDraggedRef.current = false;
      event.preventDefault();
      askMenu(at);
    };
    const scrolled = ({ timeStamp }: Event) => {
      scrolledAtRef.current = timeStamp;
    };
    element?.addEventListener("scroll", scrolled, { passive: true });
    element?.addEventListener("touchmove", refuse, { passive: false });
    element?.addEventListener("touchend", lift, { passive: false });
    return () => {
      element?.removeEventListener("scroll", scrolled);
      element?.removeEventListener("touchmove", refuse);
      element?.removeEventListener("touchend", lift);
    };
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
        ...{ id, from: pointOf(at), does: "nothing", isHeld: false },
      };
      const isMouse = event.pointerType === "mouse";
      const isGliding = event.timeStamp - scrolledAtRef.current < GlideTime;
      if (!node || (isGliding && !isMouse)) return;
      const delay = HoldDelay[isMouse ? "mouse" : "finger"];
      holdRef.current = setTimeout(hold, delay, isMouse);
    },
    onPointerMove: (event: PointerEvent) => {
      const grab = grabRef.current;
      if (grab?.pointer !== event.pointerId) return;
      const at = { x: event.clientX, y: event.clientY };
      const far = distanceOf({ ...grab, at });
      const isHeld = grab.isHeld && far < DragDistance;
      grabRef.current = { ...grab, at, isHeld };
      if (grab.does === "carry") carry();
      if (grab.does === "pan") pan();
      if (grab.does !== "nothing" || far < DragDistance) return;
      clearTimeout(holdRef.current);
      // The browser scrolls by finger.
      if (event.pointerType === "mouse")
        start(grab.id && grab.isHeld ? "carry" : "pan");
    },
    onPointerUp: (event: PointerEvent) => {
      if (grabRef.current?.pointer !== event.pointerId) return;
      const { isHeld, at } = grabRef.current;
      const dropped = isHeld ? null : carriedNow();
      if (dropped) {
        const { id, slot } = dropped;
        if (slot) dispatch({ _tag: "moveStep", id, after: slot.after });
        dispatch({ _tag: "select", id });
      }
      release();
      const isTouch = event.pointerType !== "mouse";
      heldAtRef.current = isHeld && isTouch ? at : null;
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
