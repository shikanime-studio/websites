import type {
  GraphLayout,
  GraphMetrics,
  Place,
  Point,
  Slot,
} from "./graph-layout";
import type { Graph } from "./places";
import { placeBefore, placesOf } from "./places";

/** Moving a step of the graph by dragging it. */

/** Branches are close to each other, and steps are far apart. */
const Upright = 4;

export const middleOf = ({ x, y, width, height }: Place): Point => ({
  x: x + width / 2,
  y: y + height / 2,
});

/** What an app says of a graph: how large it is drawn, and which steps stay. */
export interface Rules {
  readonly metrics: GraphMetrics;
  readonly isFixed: (id: string) => boolean;
}

/** Whether it can go elsewhere, as what is fixed and the start can't. */
export const isMovable = (
  graph: Graph,
  id: string,
  isFixed: Rules["isFixed"],
): boolean => !isFixed(id) && placeBefore(graph, id) !== undefined;

const closestTo = (slots: readonly Slot[], point: Point) =>
  slots
    .map((slot) => {
      const { x, y } = middleOf(slot);
      const [across, down] = [Math.abs(x - point.x), Math.abs(y - point.y)];
      return { slot, across, down, far: Math.hypot(across, down * Upright) };
    })
    .sort((a, b) => a.far - b.far)[0];

/**
 * Where a step goes if it is let go at this point: the closest place, or none
 * away from all of them and where it would stay as it is.
 */
export function slotAt(
  { slots }: GraphLayout,
  { metrics: { node }, isFixed }: Rules,
  graph: Graph,
  id: string,
  point: Point,
): Slot | undefined {
  const closest = closestTo(slots, point);
  if (!closest || !isMovable(graph, id, isFixed)) return undefined;
  const { slot, across, down } = closest;
  const isNear = across <= node.width && down <= node.height * 1.5;
  const isSame =
    slot.after === placeBefore(graph, id) ||
    placesOf(graph, id).includes(slot.after);
  return isNear && !isSame ? slot : undefined;
}

/**
 * How far to scroll, for each frame, with a pointer this close to an edge of
 * the view. Only towards what is out of sight: the graph is from `start` to
 * `end`, seen from the same edge as the pointer.
 */
export function scrollAt(
  at: number,
  size: number,
  { start, end }: { readonly start: number; readonly end: number },
): number {
  const edge = Math.min(40, size / 4);
  const past = at < edge ? at - edge : Math.max(0, at - (size - edge));
  const isAllSeen = past < 0 ? start >= 0 : end <= size;
  return isAllSeen ? 0 : Math.max(-1, Math.min(1, past / edge)) * 10;
}
