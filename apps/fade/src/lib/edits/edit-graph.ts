import type { Graph as DrawnGraph } from "@shikanime-studio/images";
import { BlendModeSchema, OverlaySchema } from "@shikanime-studio/images";
import { Schema } from "effect";

/**
 * The steps of an edit, and how to find and move them. A graph is a series of
 * steps. A step is an overlay, or a split with branches that are series again.
 * Everything in a graph has an id: overlays, splits and branches.
 */

const step = {
  id: Schema.String,
  name: Schema.String,
  visible: Schema.Boolean,
};

const LayerSchema = Schema.Struct({
  ...step,
  ...OverlaySchema.fields,
  /** Which preset it is, if it was put there as one. */
  preset: Schema.optionalKey(Schema.String),
});

/** One overlay of a graph. */
export type Layer = typeof LayerSchema.Type;

export interface Branch {
  readonly id: string;
  /** None is the photo as it was before the split. */
  readonly steps: Graph;
}

/** Branches that start from the same picture, and are blended again. */
export interface Split {
  readonly id: string;
  readonly name: string;
  readonly visible: boolean;
  readonly opacity: number;
  readonly blend: typeof BlendModeSchema.Type;
  readonly branches: readonly Branch[];
}

export type Step = Layer | Split;
export type Graph = readonly Step[];

export const FewestBranches = 2;

const StepSchema: Schema.Codec<Step> = Schema.Union([
  LayerSchema,
  Schema.Struct({
    ...step,
    opacity: Schema.Finite,
    blend: BlendModeSchema,
    branches: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        steps: Schema.Array(
          Schema.suspend((): Schema.Codec<Step> => StepSchema),
        ),
      }),
    ).check(Schema.isMinLength(FewestBranches)),
  }),
]);

export const GraphSchema = Schema.Array(StepSchema).check(
  Schema.isMinLength(1),
);

export const isSplit = (step: Step): step is Split => "branches" in step;

/** Whether an overlay is for a part of the photo, or for some of its colors. */
export const isMasked = ({ mask, range }: Layer): boolean =>
  mask.kind !== "all" || range !== undefined;

/**
 * The last step for all of the photo, and in no split, that is such a one. The
 * preset is never it: what is moved after it is not a part of it.
 */
export const lastWhole = (
  graph: Graph,
  isWanted: (layer: Layer) => boolean,
): Layer | undefined =>
  graph
    .filter(
      (step): step is Layer =>
        !isSplit(step) && !isMasked(step) && step.preset === undefined,
    )
    .reverse()
    .find(isWanted);

/** Every step, in the order they are drawn, a split before what is in it. */
export const stepsIn = (graph: Graph): readonly Step[] =>
  graph.flatMap((step) =>
    isSplit(step)
      ? [step, ...step.branches.flatMap(({ steps }) => stepsIn(steps))]
      : [step],
  );

/** Every overlay, in the order they are drawn. */
export const layersIn = (graph: Graph): readonly Layer[] =>
  stepsIn(graph).filter((step): step is Layer => !isSplit(step));

/**
 * What can be followed by a step: the steps, and the starts of branches. They
 * are in the order of the drawing, so a split comes after what is in it.
 */
export const placesIn = (graph: Graph): readonly string[] =>
  graph.flatMap((step) =>
    isSplit(step)
      ? [
          ...step.branches.flatMap(({ id, steps }) => [id, ...placesIn(steps)]),
          step.id,
        ]
      : [step.id],
  );

const mapBranches = (
  split: Split,
  change: (branch: Branch) => Graph,
): Split => ({
  ...split,
  branches: split.branches.map((branch) => ({
    ...branch,
    steps: change(branch),
  })),
});

/** The graph with some steps changed, at any depth. */
export const mapSteps = (graph: Graph, change: (step: Step) => Step): Graph =>
  graph.map((step) => {
    const changed = change(step);
    return isSplit(changed)
      ? mapBranches(changed, ({ steps }) => mapSteps(steps, change))
      : changed;
  });

/** The graph with only some of its steps. What is in a split goes with it. */
export const filterSteps = (
  graph: Graph,
  isKept: (step: Step) => boolean,
): Graph =>
  graph
    .filter(isKept)
    .map((step) =>
      isSplit(step)
        ? mapBranches(step, ({ steps }) => filterSteps(steps, isKept))
        : step,
    );

/** Put steps after a step, or at the start of a branch. */
export const insertAfter = (graph: Graph, added: Graph, after: string): Graph =>
  graph.flatMap((step) => {
    const here = isSplit(step)
      ? mapBranches(step, ({ id, steps }) => [
          ...(id === after ? added : []),
          ...insertAfter(steps, added, after),
        ])
      : step;
    return step.id === after ? [here, ...added] : [here];
  });

/** The step or the empty branch with this id. */
export function nodeOf(graph: Graph, id: string): Step | Branch | undefined {
  const steps = stepsIn(graph);
  const branches = steps.filter(isSplit).flatMap((split) => split.branches);
  return (
    steps.find((step) => step.id === id) ??
    branches.find((branch) => branch.id === id && branch.steps.length === 0)
  );
}

/**
 * All that leads to a node, and itself: what is drawn up to there. In a branch
 * that is what comes before the split, and then the branch alone.
 */
export function graphUpTo(graph: Graph, id: string): Graph | undefined {
  for (const [index, step] of graph.entries()) {
    if (step.id === id) return graph.slice(0, index + 1);
    if (!isSplit(step)) continue;
    const before = graph.slice(0, index);
    for (const branch of step.branches) {
      if (branch.id === id) return before;
      const inside = graphUpTo(branch.steps, id);
      if (inside) return [...before, ...inside];
    }
  }
  return undefined;
}

/** The places in a step, which go where it goes. Its own is the last. */
export const placesOf = (graph: Graph, id: string): readonly string[] =>
  placesIn(stepsIn(graph).filter((step) => step.id === id));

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

/** The same graph, with ids of its own. */
export const withNewIds = (graph: Graph, newId: () => string): Graph =>
  mapSteps(graph, (step) => {
    const id = newId();
    if (!isSplit(step)) return { ...step, id };
    const branches = step.branches.map((branch) => ({
      ...branch,
      id: newId(),
    }));
    return { ...step, id, branches };
  });

/** What the renderer draws: the visible steps, without their names. */
export const drawnGraph = (graph: Graph): DrawnGraph =>
  graph
    .filter(({ visible }) => visible)
    .map((step) => {
      if (isSplit(step)) {
        const { branches, blend, opacity } = step;
        const drawn = branches.map(({ steps }) => drawnGraph(steps));
        return { branches: drawn, blend, opacity };
      }
      const { modules, mask, opacity, range, spots, reshape, picture } = step;
      return {
        ...{ modules, mask, opacity },
        ...(range && { range }),
        ...(spots && { spots }),
        ...(reshape && { reshape }),
        ...(picture !== undefined && { picture }),
      };
    });
