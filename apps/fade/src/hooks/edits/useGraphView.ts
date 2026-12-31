import type { GraphLayout, Place, Point } from "../../lib/edits/graph-layout";
import { useAtomValue } from "@effect/atom-react";
import { useEffect, useEffectEvent, useRef } from "react";
import { activeEditsAtom } from "../../lib/edits/edits-atoms";
import { middleOfSight } from "../../lib/edits/graph-view";

const middleOf = ({ x, y, width, height }: Place): Point => ({
  x: x + width / 2,
  y: y + height / 2,
});

/** Whether these places share a part, and whether the first is all in the second. */
const touches = (a: Place, b: Place): boolean =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;
const isWithin = (a: Place, b: Place): boolean =>
  a.x >= b.x &&
  a.y >= b.y &&
  a.x + a.width <= b.x + b.width &&
  a.y + a.height <= b.y + b.height;

/** The step that was added since, if it is one. A crop is added without a choice. */
const addedSince = (before: GraphLayout, now: GraphLayout) => {
  const known = new Set(before.nodes.map(({ id }) => id));
  const added = now.nodes.filter(({ id }) => !known.has(id));
  return added.length === 1 ? added[0] : undefined;
};

/**
 * What the graph is seen through. As the graph grows, it keeps all of it in the
 * middle of the panel, or of one that is larger the step that was added or is
 * chosen. Else, and once it was moved by hand, it stays there, unless a step is
 * chosen that is out of sight. Another photo starts anew.
 */
export function useGraphView(
  layout: GraphLayout,
  chosen: Place | undefined,
  lastId: string | undefined,
) {
  const photo = useAtomValue(activeEditsAtom)?.key;
  const { width, height } = layout;
  /** With what a small window has beside the graph. */
  const panelRef = useRef<HTMLElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<HTMLDivElement>(null);
  const middleRef = useRef<Point>(null);
  const wasMovedRef = useRef(false);
  /** The graph as it was when it was last looked at. */
  const layoutRef = useRef(layout);
  const photoRef = useRef(photo);

  /** Where a point of the screen is in the graph. */
  const pointOf = ({ x, y }: Point): Point => {
    const { left, top } = graphRef.current!.getBoundingClientRect();
    return { x: x - left, y: y - top };
  };
  /** Where something on the screen is in the graph. */
  const placeOf = (element: Element): Place => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return { ...pointOf({ x: left, y: top }), width, height };
  };
  /** The part of the graph that is in sight. */
  const seen = (): Place => placeOf(viewRef.current!);
  /** "auto" is smooth, for who wants things to move. */
  const show = (to: Point, behavior: ScrollBehavior) => {
    const { x, y } = middleOf(seen());
    viewRef.current!.scrollBy({ left: to.x - x, top: to.y - y, behavior });
  };
  const fit = (behavior: ScrollBehavior, wanted = chosen) => {
    const view = seen();
    const panel = middleOf(placeOf(panelRef.current!));
    const at = middleOf(wanted ?? { x: 0, y: 0, width, height });
    const x = middleOfSight({
      ...{ graph: width, chosen: at.x, view: view.width },
      aside: panel.x - middleOf(view).x,
    });
    const y = middleOfSight({
      ...{ graph: height, chosen: at.y, view: view.height },
      aside: panel.y - middleOf(view).y,
    });
    show({ x, y }, behavior);
  };

  const follow = useEffectEvent(() => {
    if (photoRef.current !== photo) {
      photoRef.current = photo;
      wasMovedRef.current = false;
      fit("instant");
      return;
    }
    const { current: before } = layoutRef;
    const isSameSize = before.width === width && before.height === height;
    if (!wasMovedRef.current && !isSameSize) {
      fit("auto", addedSince(before, layout) ?? chosen);
      return;
    }
    if (!chosen) return;
    // What was clicked at the edge stays under the pointer, for a double click
    // and for what is beside it.
    const isInSight = before === layout ? touches : isWithin;
    if (!isInSight(chosen, seen())) show(middleOf(chosen), "auto");
  });
  const { id, x, y } = { id: undefined, x: 0, y: 0, ...chosen };
  useEffect(() => follow(), [photo, id, x, y, width, height]);
  // After the other, which is not told of a graph with other settings only.
  useEffect(() => {
    layoutRef.current = layout;
  }, [layout]);

  // The page takes the graph away before it stops telling of its size.
  const isGone = () =>
    !graphRef.current || !viewRef.current || !panelRef.current;
  const resize = useEffectEvent(() => {
    if (isGone()) return;
    const middle = middleRef.current;
    if (wasMovedRef.current && middle) show(middle, "instant");
    else fit("instant");
  });
  useEffect(() => {
    const observer = new ResizeObserver(() => resize());
    observer.observe(viewRef.current!);
    return () => observer.disconnect();
  }, []);

  return {
    ...{ panelRef, viewRef, graphRef, pointOf },
    /** Someone moves it by hand. */
    moved: () => {
      wasMovedRef.current = true;
    },
    /** From wherever it was moved, back to where the steps end. */
    toLastStep: () => {
      const last = layout.nodes.find(({ id }) => id === lastId);
      if (!last) return;
      wasMovedRef.current = true;
      show(middleOf(last), "auto");
    },
    onScroll: () => {
      if (isGone()) return;
      middleRef.current = middleOf(seen());
    },
  };
}
