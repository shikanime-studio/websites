import type { GraphMetrics } from "../graph/graph-layout";
import type { Graph, GraphBranch, GraphStep } from "../graph/places";
import * as fc from "fast-check";

/** Graphs for tests, with splits in splits. */

/** Sizes that are all different, so that none is taken for another. */
export const metrics: GraphMetrics = {
  node: { width: 120, height: 44 },
  joint: { width: 60, height: 28 },
  next: { width: 80, height: 36 },
  gap: { x: 32, y: 12 },
};

/** Any graph with at least one step. */
export const graphs: fc.Arbitrary<Graph> = fc
  .letrec<{ steps: Graph; step: GraphStep }>((tie) => ({
    steps: fc.array(tie("step"), { maxLength: 4 }),
    step: fc.oneof(
      { depthSize: "small", withCrossShrink: true },
      { weight: 3, arbitrary: fc.record({ id: fc.uuid() }) },
      fc.record({
        id: fc.uuid(),
        branches: fc.array(fc.record({ id: fc.uuid(), steps: tie("steps") }), {
          ...{ minLength: 2, maxLength: 3 },
        }),
      }),
    ),
  }))
  .steps.filter((steps) => steps.length > 0);

/** Every step, a split before what is in it. */
export const stepsIn = (graph: Graph): readonly GraphStep[] =>
  graph.flatMap((step) => [
    step,
    ...(step.branches ?? []).flatMap(({ steps }) => stepsIn(steps)),
  ]);

export const emptyBranchesIn = (graph: Graph): readonly GraphBranch[] =>
  stepsIn(graph)
    .flatMap(({ branches = [] }) => branches)
    .filter(({ steps }) => steps.length === 0);
