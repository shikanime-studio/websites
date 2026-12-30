/** Which part of a graph its panel shows, along one side of it. */

interface Sight {
  /** How long the graph is. */
  readonly graph: number;
  /** The middle of the chosen step in it. */
  readonly chosen: number;
  /** What the graph is seen through. */
  readonly view: number;
  /** How far the middle of the panel is after that of the view. */
  readonly aside: number;
}

/** Left free before and after the graph, where there is room for it. */
const Edge = 8;

const clamp = (value: number, least: number, most: number): number =>
  Math.min(most, Math.max(least, value));

/**
 * The point of the graph for the middle of the view. A graph that fits is in
 * the middle of the whole panel, whose buttons take room on one side only, or
 * as close to it as they let it. Of a longer one, the chosen step is in the
 * middle, but never with an empty place beside the graph.
 */
export function middleOfSight({ graph, chosen, view, aside }: Sight): number {
  const spare = (view - graph) / 2;
  if (spare < 0) {
    return clamp(chosen, view / 2 - Edge, graph - view / 2 + Edge);
  }
  const most = Math.max(0, spare - Edge);
  return graph / 2 - clamp(aside, -most, most);
}
