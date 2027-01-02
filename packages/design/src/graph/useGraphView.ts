import type { GraphLayout, PlacedNode, Point } from "./graph-layout";
import { useEffect, useEffectEvent, useRef } from "react";
import { middleOf } from "./graph-drag";
import { addedSince, isWithin, touches } from "./graph-view";
import { useSight } from "./useSight";

interface Looked {
  readonly layout: GraphLayout;
  /** Whether the layout has all of it as wide as it is, and will stay. */
  readonly isMeasured: boolean;
  readonly chosen: PlacedNode | undefined;
  /** What the graph is of. Another one is looked at anew. */
  readonly subject: string | undefined;
}

type Sight = ReturnType<typeof useSight>;

/** Keeps in sight what matters as the graph or the choice changes. */
function useFollowing(
  { seen, show, fit }: Sight,
  { layout, isMeasured, chosen, subject }: Looked,
) {
  const wasMovedRef = useRef(false);
  /** The graph as it was when it was last looked at. */
  const layoutRef = useRef(layout);
  const subjectRef = useRef(subject);
  const { width, height } = layout;

  const follow = useEffectEvent(() => {
    if (!isMeasured) return;
    if (subjectRef.current !== subject) {
      subjectRef.current = subject;
      wasMovedRef.current = false;
      fit("instant", chosen);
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
  useEffect(() => follow(), [isMeasured, subject, id, x, y, width, height]);
  // After the other, which is not told of a graph with other settings only.
  useEffect(() => {
    if (isMeasured) layoutRef.current = layout;
  }, [layout, isMeasured]);
  return wasMovedRef;
}

/**
 * What the graph is seen through. As the graph grows, it keeps all of it in the
 * middle of the panel, or of one that is larger the step that was added or is
 * chosen. Else, and once it was moved by hand, it stays there, unless a step is
 * chosen that is out of sight. A graph of something else starts anew.
 */
export function useGraphView(looked: Looked, lastId: string | undefined) {
  const { layout, chosen } = looked;
  const sight = useSight(layout);
  const { panelRef, viewRef, graphRef, pointOf, seen, show, fit } = sight;
  const wasMovedRef = useFollowing(sight, looked);
  const middleRef = useRef<Point>(null);

  const resize = useEffectEvent(() => {
    if (sight.isGone()) return;
    const middle = middleRef.current;
    if (wasMovedRef.current && middle) show(middle, "instant");
    else fit("instant", chosen);
  });
  useEffect(() => {
    const observer = new ResizeObserver(() => resize());
    observer.observe(viewRef.current!);
    return () => observer.disconnect();
  }, [viewRef]);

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
      if (sight.isGone()) return;
      middleRef.current = middleOf(seen());
    },
  };
}

export type GraphView = ReturnType<typeof useGraphView>;
