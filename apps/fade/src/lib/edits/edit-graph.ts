import type { Graph as DrawnGraph } from "@shikanime-studio/images";
import { BlendModeSchema, OverlaySchema } from "@shikanime-studio/images";
import { Schema } from "effect";

export { placeBeside, placesIn } from "@shikanime-studio/design/graph/places";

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

const { modules, mask, opacity, range } = OverlaySchema.fields;

/** What a preset does to people, wherever they are in a photo. */
export const PeopleEditSchema = Schema.Struct({
  name: Schema.String,
  ...{ modules, mask, opacity, range },
});
export type PeopleEdit = typeof PeopleEditSchema.Type;

/**
 * What someone called the points and wheels of a module: by module, and then by
 * the parameter that each is named by.
 */
const PointNamesSchema = Schema.Record(
  Schema.String,
  Schema.Record(Schema.String, Schema.NonEmptyString),
);
export type PointNames = typeof PointNamesSchema.Type;

const LayerSchema = Schema.Struct({
  ...step,
  ...OverlaySchema.fields,
  /** Drawn right after it, each as strong as it is times the strength of this. */
  people: Schema.optionalKey(Schema.Array(PeopleEditSchema)),
  /** Those of its points that don't have the name that Fade gives them. */
  names: Schema.optionalKey(PointNamesSchema),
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

const drawnPeople = ({ people = [], opacity: all }: Layer): DrawnGraph =>
  people.map(({ modules, mask, opacity, range }) => ({
    ...{ modules, mask, opacity: opacity * all },
    ...(range && { range }),
  }));

/**
 * Where an overlay is among those of a graph, or -1. A preset for people is
 * followed by what it does to them.
 */
export function placeAmong(graph: Graph, id: string): number {
  const all = layersIn(graph);
  const index = all.findIndex((layer) => layer.id === id);
  const before = all.slice(0, Math.max(0, index));
  return before.reduce(
    (place, { people = [] }) => place + people.length,
    index,
  );
}

/** The same among those that are drawn: -1 for one that is hidden. */
export const drawnPlaceOf = (graph: Graph, id: string): number =>
  placeAmong(
    filterSteps(graph, ({ visible }) => visible),
    id,
  );

/** What the renderer draws: the visible steps, without their names. */
export const drawnGraph = (graph: Graph): DrawnGraph =>
  graph
    .filter(({ visible }) => visible)
    .flatMap((step): DrawnGraph => {
      if (isSplit(step)) {
        const { branches, blend, opacity } = step;
        const drawn = branches.map(({ steps }) => drawnGraph(steps));
        return [{ branches: drawn, blend, opacity }];
      }
      const { modules, mask, opacity, range, spots, reshape, picture } = step;
      const own = {
        ...{ modules, mask, opacity },
        ...(range && { range }),
        ...(spots && { spots }),
        ...(reshape && { reshape }),
        ...(picture !== undefined && { picture }),
      };
      return [own, ...drawnPeople(step)];
    });
