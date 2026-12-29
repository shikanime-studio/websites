import type { GraphLayout, Place, Point } from "../../lib/edits/graph-layout";
import { useEffect, useEffectEvent, useRef } from "react";

const middleOf = ({ x, y, width, height }: Place): Point => ({
  x: x + width / 2,
  y: y + height / 2,
});

/**
 * What the graph is seen through. It keeps all of the graph in the middle, or
 * the chosen step of one that is larger. Once it was moved by hand it stays
 * there, unless a step is chosen that is out of sight.
 */
export function useGraphView(
  { width, height }: GraphLayout,
  chosen: Place | undefined,
) {
  const viewRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<HTMLDivElement>(null);
  const middleRef = useRef<Point>(null);
  const wasMovedRef = useRef(false);

  /** Where a point of the screen is in the graph. */
  const pointOf = ({ x, y }: Point): Point => {
    const { left, top } = graphRef.current!.getBoundingClientRect();
    return { x: x - left, y: y - top };
  };
  /** The part of the graph that is in sight. */
  const seen = (): Place => {
    const { left, top, width, height } =
      viewRef.current!.getBoundingClientRect();
    return { ...pointOf({ x: left, y: top }), width, height };
  };
  /** "auto" is smooth, for who wants things to move. */
  const show = (to: Point, behavior: ScrollBehavior) => {
    const { x, y } = middleOf(seen());
    viewRef.current!.scrollBy({ left: to.x - x, top: to.y - y, behavior });
  };
  const fit = (behavior: ScrollBehavior) => {
    const view = seen();
    const all = middleOf({ x: 0, y: 0, width, height });
    const at = chosen ? middleOf(chosen) : all;
    const x = width <= view.width ? all.x : at.x;
    show({ x, y: height <= view.height ? all.y : at.y }, behavior);
  };

  const follow = useEffectEvent(() => {
    if (!wasMovedRef.current) return fit("auto");
    if (!chosen) return;
    const view = seen();
    const isInSight =
      chosen.x >= view.x &&
      chosen.y >= view.y &&
      chosen.x + chosen.width <= view.x + view.width &&
      chosen.y + chosen.height <= view.y + view.height;
    if (!isInSight) show(middleOf(chosen), "auto");
  });
  const { id, x, y } = { id: undefined, x: 0, y: 0, ...chosen };
  useEffect(() => follow(), [id, x, y, width, height]);

  const resize = useEffectEvent(() => {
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
    ...{ viewRef, graphRef, pointOf },
    /** Someone moves it by hand. */
    moved: () => {
      wasMovedRef.current = true;
    },
    onScroll: () => {
      middleRef.current = middleOf(seen());
    },
  };
}
