import type { Graph, GraphBranch, GraphStep } from "./places";

/** Where the steps of a graph are drawn, from left to right, and their wires. */

export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

export type Place = Point & Size;

/** How large things are at least. What says more than fits grows wider. */
export interface GraphMetrics {
  /** A step, or a branch with nothing in it. */
  readonly node: Size;
  /** The start of the graph, and where branches come together. */
  readonly joint: Size;
  /** After the last step, where another one can go. */
  readonly next: Size;
  /** Between steps, and between branches. */
  readonly gap: Point;
}

/** How wide each place is with what it says, by its id. */
export type Widths = ReadonlyMap<string, number>;

interface Measured extends GraphMetrics {
  readonly widths: Widths;
}

/** The place after the last step, which has no id of its own. */
export const NextPlace = "studio-graph-next";

/**
 * A step, what comes before the first of them, or a branch without any. A step
 * that splits is drawn where its branches come together.
 */
export type PlacedNode = Place & {
  readonly kind: "start" | "step" | "split" | "branch";
  readonly id: string;
};

/** From the right side of a node to the left side of another. */
export interface Wire {
  readonly from: Point;
  readonly to: Point;
}

/** Where a step can be put, and what shows it: a line in a wire, or a branch. */
export type Slot = Place & {
  /** What the step would follow: another one, or the start of a branch. */
  readonly after: string;
};

interface Drawing {
  readonly nodes: readonly PlacedNode[];
  readonly wires: readonly Wire[];
  readonly slots: readonly Slot[];
  /** A point on each wire between two steps, to put another there. */
  readonly between: readonly (Point & Pick<Slot, "after">)[];
}

export interface GraphLayout extends Drawing, Size {
  /** Where the next step can go, after the last one. */
  readonly next: Place;
}

/** How wide the line is that shows where a step goes. */
const LineWidth = 4;

const sum = (values: readonly number[]) =>
  values.reduce((all, value) => all + value, 0);

const together = (drawings: readonly Partial<Drawing>[]): Drawing => ({
  nodes: drawings.flatMap(({ nodes = [] }) => nodes),
  wires: drawings.flatMap(({ wires = [] }) => wires),
  slots: drawings.flatMap(({ slots = [] }) => slots),
  between: drawings.flatMap(({ between = [] }) => between),
});

/** As large as it has to be for what it says. */
const grown = (least: Size, id: string, { widths }: Measured): Size => ({
  width: Math.max(least.width, widths.get(id) ?? 0),
  height: least.height,
});

function sizeOfStep({ id, branches }: GraphStep, metrics: Measured): Size {
  if (!branches) return grown(metrics.node, id, metrics);
  const { gap } = metrics;
  const joint = grown(metrics.joint, id, metrics);
  const sizes = branches.map((branch) => sizeOfBranch(branch, metrics));
  const heights = sizes.map(({ height }) => height);
  return {
    width: Math.max(...sizes.map(({ width }) => width)) + gap.x + joint.width,
    height: sum(heights) + gap.y * (heights.length - 1),
  };
}

/** The room that its steps take. Without any it has a place to fill. */
function sizeOfBranch({ id, steps }: GraphBranch, metrics: Measured): Size {
  return steps.length === 0
    ? grown(metrics.node, id, metrics)
    : sizeOf(steps, metrics);
}

function sizeOf(graph: Graph, metrics: Measured): Size {
  const sizes = graph.map((step) => sizeOfStep(step, metrics));
  const gaps = metrics.gap.x * (sizes.length - 1);
  return {
    width: sum(sizes.map(({ width }) => width)) + gaps,
    height: Math.max(...sizes.map(({ height }) => height)),
  };
}

/** How many splits start where these steps do, one in the other. */
const startsIn = ([first]: Graph): number =>
  first?.branches
    ? 1 + Math.max(...first.branches.map(({ steps }) => startsIn(steps)))
    : 0;

/** A box from a point on, in the middle of its line. */
const boxAt = ({ x, y }: Point, { width, height }: Size): Place => ({
  ...{ x, y: y - height / 2 },
  ...{ width, height },
});
const wiresTo = (to: Point, from: readonly Point[]): readonly Wire[] =>
  from.map((start) => ({ from: start, to }));
const lineAt = (after: string, { x, y }: Point, height: number): Slot => ({
  ...{ after, x: x - LineWidth / 2, y: y - height / 2 },
  ...{ width: LineWidth, height },
});

/** Steps that are drawn, and where the wire goes on from. */
interface Drawn {
  readonly drawing: Drawing;
  readonly end: Point;
}

/**
 * The start of a branch. Where splits start in splits their starts lie on one
 * wire, so the outer ones are further from the step.
 */
function startOf(
  { id, steps }: GraphBranch,
  { x, y }: Point,
  { gap, node }: GraphMetrics,
): Partial<Drawing> {
  const splits = startsIn(steps);
  const at = { x: x - gap.x * (1 / 4 + splits / (splits + 1) / 2), y };
  return {
    slots: [lineAt(id, at, node.height)],
    between: [{ after: id, ...at }],
  };
}

function drawBranch(
  branch: GraphBranch,
  at: Point,
  from: Point,
  metrics: Measured,
): Drawn {
  const { id, steps } = branch;
  if (steps.length > 0) {
    const inside = drawSteps(steps, at, from, metrics);
    const start = startOf(branch, at, metrics);
    return { ...inside, drawing: together([start, inside.drawing]) };
  }
  const size = grown(metrics.node, id, metrics);
  const empty = boxAt(at, size);
  return {
    drawing: {
      nodes: [{ ...empty, kind: "branch", id }],
      wires: wiresTo(at, [from]),
      slots: [{ ...empty, after: id }],
      between: [],
    },
    end: { x: at.x + size.width, y: at.y },
  };
}

/** Branches from the top down, each in the middle of its own height. */
function drawBranches(
  branches: readonly GraphBranch[],
  { x, y }: Point,
  from: Point,
  metrics: Measured,
): readonly Drawn[] {
  const heights = branches.map(
    (branch) => sizeOfBranch(branch, metrics).height,
  );
  const all = sum(heights) + metrics.gap.y * (heights.length - 1);
  return branches.map((branch, index) => {
    const above = sum(heights.slice(0, index)) + metrics.gap.y * index;
    const middle = y - all / 2 + above + (heights[index] ?? 0) / 2;
    return drawBranch(branch, { x, y: middle }, from, metrics);
  });
}

function drawStep(
  step: GraphStep,
  at: Point,
  from: Point,
  metrics: Measured,
): Drawn {
  const { id, branches } = step;
  const size = sizeOfStep(step, metrics);
  const end = { x: at.x + size.width, y: at.y };
  if (!branches) {
    const nodes = [{ ...boxAt(at, size), kind: "step", id } as const];
    const wires = wiresTo(at, [from]);
    return { drawing: { nodes, wires, slots: [], between: [] }, end };
  }
  const drawn = drawBranches(branches, at, from, metrics);
  const joining = grown(metrics.joint, id, metrics);
  const joint = { x: end.x - joining.width, y: at.y };
  const ends = drawn.map((branch) => branch.end);
  const split: Partial<Drawing> = {
    nodes: [{ ...boxAt(joint, joining), kind: "split", id }],
    wires: wiresTo(joint, ends),
  };
  const inside = drawn.map(({ drawing }) => drawing);
  return { drawing: together([...inside, split]), end };
}

/** The place after a step, with a button for it on the way to another one. */
function afterStep(
  { id }: GraphStep,
  following: GraphStep | undefined,
  { x, y }: Point,
  { gap, node }: GraphMetrics,
): Drawing {
  const slot = lineAt(id, { x: x + gap.x / 4, y }, node.height);
  // A wire that goes to branches bends, with places of theirs on it.
  const button = x + gap.x / (following && !following.branches ? 2 : 4);
  return {
    ...{ nodes: [], wires: [], slots: [slot] },
    between: [{ after: id, x: button, y }],
  };
}

/** Puts steps along a line. */
function drawSteps(
  steps: Graph,
  at: Point,
  from: Point,
  metrics: Measured,
): Drawn {
  const [step, ...rest] = steps;
  if (!step) return { drawing: together([]), end: from };
  const { drawing, end } = drawStep(step, at, from, metrics);
  const after = afterStep(step, rest[0], end, metrics);
  const next = { x: end.x + metrics.gap.x, y: end.y };
  const others = drawSteps(rest, next, end, metrics);
  return {
    drawing: together([drawing, after, others.drawing]),
    end: others.end,
  };
}

const noWidths: Widths = new Map();

/** Places a graph after its start, which has an id as if it were a step. */
export function layoutGraph(
  graph: Graph,
  least: GraphMetrics,
  start: string,
  widths = noWidths,
): GraphLayout {
  const metrics = { ...least, widths };
  const { gap } = metrics;
  const joint = grown(metrics.joint, start, metrics);
  const following = grown(metrics.next, NextPlace, metrics);
  const size = sizeOf(graph, metrics);
  const height = Math.max(size.height, joint.height, following.height);
  const y = height / 2;
  const first = boxAt({ x: 0, y }, joint);
  const from = { x: joint.width, y };
  const steps = drawSteps(graph, { x: from.x + gap.x, y }, from, metrics);
  const last = { x: steps.end.x + gap.x, y };
  const next = boxAt(last, following);
  const { nodes, wires, slots, between } = steps.drawing;
  const lastId = graph.at(-1)?.id;
  return {
    ...{ width: next.x + next.width, height, next, slots },
    nodes: [{ ...first, kind: "start", id: start }, ...nodes],
    wires: [...wires, ...wiresTo(last, [steps.end])],
    // After the last step is the place for the next one.
    between: between.filter(({ after }) => after !== lastId),
  };
}
