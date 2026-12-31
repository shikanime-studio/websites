import type { Place, Point, Size } from "./graph-layout";
import { useRef } from "react";
import { middleOf } from "./graph-drag";
import { middleOfSight } from "./graph-view";

/** What the graph is seen through, and where that is in the graph. */
export function useSight({ width, height }: Size) {
  /** With what stands beside the graph. */
  const panelRef = useRef<HTMLElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<HTMLDivElement>(null);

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
  /** Shows all of it, or of a longer one the part around this place. */
  const fit = (behavior: ScrollBehavior, wanted: Place | undefined) => {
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
  /** The page takes the graph away before it stops telling of its size. */
  const isGone = () =>
    !graphRef.current || !viewRef.current || !panelRef.current;

  return { panelRef, viewRef, graphRef, pointOf, seen, show, fit, isGone };
}
