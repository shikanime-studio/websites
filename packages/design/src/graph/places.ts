/**
 * The steps of a graph, and the places in it. A graph is a series of steps. A
 * step can split in branches, which are series again and come together after
 * it. Steps and branches have an id each, so what an app keeps with a step of
 * its own is no matter here.
 */

export interface GraphStep {
  readonly id: string;
  /** What it splits in, if it does. */
  readonly branches?: readonly GraphBranch[];
}

export interface GraphBranch {
  readonly id: string;
  readonly steps: Graph;
}

export type Graph = readonly GraphStep[];

const allSteps = (graph: Graph): readonly GraphStep[] =>
  graph.flatMap((step) => [
    step,
    ...(step.branches ?? []).flatMap(({ steps }) => allSteps(steps)),
  ]);

/**
 * What can be followed by a step: the steps, and the starts of branches. They
 * are in the order of the drawing, so a split comes after what is in it.
 */
export const placesIn = (graph: Graph): readonly string[] =>
  graph.flatMap(({ id, branches = [] }) => [
    ...branches.flatMap((branch) => [branch.id, ...placesIn(branch.steps)]),
    id,
  ]);

/** The places in a step, which go where it goes. Its own is the last. */
export const placesOf = (graph: Graph, id: string): readonly string[] =>
  placesIn(allSteps(graph).filter((step) => step.id === id));

/** What a step follows now. None for the first of the graph. */
export function placeBefore(graph: Graph, id: string): string | undefined {
  const [first] = placesOf(graph, id);
  const places = placesIn(graph);
  return first === undefined ? undefined : places[places.indexOf(first) - 1];
}

/**
 * What a step has to follow to go one place earlier or later: past its
 * neighbour, or in or out of a branch. None at the ends of the graph.
 */
export function placeBeside(
  graph: Graph,
  id: string,
  by: -1 | 1,
): string | undefined {
  const own = placesOf(graph, id);
  const now = placeBefore(graph, id);
  if (now === undefined) return undefined;
  const places = placesIn(graph).filter((place) => !own.includes(place));
  return places[places.indexOf(now) + by];
}

const mapBranches = (
  step: GraphStep,
  change: (branch: GraphBranch) => Graph,
): GraphStep =>
  step.branches
    ? {
        ...step,
        branches: step.branches.map((branch) => ({
          ...branch,
          steps: change(branch),
        })),
      }
    : step;

const without = (graph: Graph, id: string): Graph =>
  graph
    .filter((step) => step.id !== id)
    .map((step) => mapBranches(step, ({ steps }) => without(steps, id)));

const insertAfter = (graph: Graph, added: Graph, after: string): Graph =>
  graph.flatMap((step) => [
    mapBranches(step, ({ id, steps }) => [
      ...(id === after ? added : []),
      ...insertAfter(steps, added, after),
    ]),
    ...(step.id === after ? added : []),
  ]);

/** The graph with a step at another place, which is not in the step itself. */
export const moveStep = (graph: Graph, id: string, after: string): Graph =>
  insertAfter(
    without(graph, id),
    allSteps(graph).filter((step) => step.id === id),
    after,
  );
