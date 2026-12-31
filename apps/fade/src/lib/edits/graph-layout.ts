import type { Branch, Graph, Layer, Split } from "./edit-graph";
import { isSplit } from "./edit-graph";

/** Where the steps of an edit are drawn, from left to right, and their wires. */

export interface Metrics {
  /** An overlay, or a branch with nothing in it. */
  readonly node: { readonly width: number; readonly height: number };
  /** The start of the graph, and where branches are blended. */
  readonly joint: { readonly width: number; readonly height: number };
  /** After the last step, where another one can go. */
  readonly next: { readonly width: number; readonly height: number };
  /** Between steps, and between branches. */
  readonly gap: { readonly x: number; readonly y: number };
}

export interface Place {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export type PlacedNode = Place &
  (
    | { readonly kind: "photo"; readonly id: "photo" }
    | { readonly kind: "layer"; readonly id: string; readonly layer: Layer }
    | { readonly kind: "split"; readonly id: string; readonly split: Split }
    | { readonly kind: "branch"; readonly id: string; readonly branch: Branch }
  );

export interface Point {
  readonly x: number;
  readonly y: number;
}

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

export interface GraphLayout {
  readonly width: number;
  readonly height: number;
  readonly nodes: readonly PlacedNode[];
  readonly wires: readonly Wire[];
  readonly slots: readonly Slot[];
  /** A point on each wire between two steps, to put another there. */
  readonly between: readonly (Point & Pick<Slot, "after">)[];
  /** Where the next step can go, after the last one. */
  readonly next: Place;
}

const sum = (values: readonly number[]) =>
  values.reduce((all, value) => all + value, 0);

/** The room that steps take. A branch without any has a place to fill. */
function sizeOf(graph: Graph, metrics: Metrics): Omit<Place, "x" | "y"> {
  const { node, joint, gap } = metrics;
  if (graph.length === 0) return node;
  const sizes = graph.map((step) => {
    if (!isSplit(step)) return node;
    const branches = step.branches.map(({ steps }) => sizeOf(steps, metrics));
    const heights = branches.map(({ height }) => height);
    return {
      width:
        Math.max(...branches.map(({ width }) => width)) + gap.x + joint.width,
      height: sum(heights) + gap.y * (heights.length - 1),
    };
  });
  return {
    width: sum(sizes.map(({ width }) => width)) + gap.x * (sizes.length - 1),
    height: Math.max(...sizes.map(({ height }) => height)),
  };
}

/** How many splits start where these steps do, one in the other. */
const startsIn = ([first]: Graph): number =>
  first && isSplit(first)
    ? 1 + Math.max(...first.branches.map(({ steps }) => startsIn(steps)))
    : 0;

/** How wide the line is that shows where a step goes. */
const LineWidth = 4;

export function layoutGraph(graph: Graph, metrics: Metrics): GraphLayout {
  const { node, joint, gap } = metrics;
  const nodes: PlacedNode[] = [];
  const wires: Wire[] = [];
  const slots: Slot[] = [];
  const between: GraphLayout["between"][number][] = [];
  const last = graph.at(-1)?.id;
  const size = sizeOf(graph, metrics);
  const height = Math.max(size.height, joint.height, metrics.next.height);

  /** A box around a line, which wires from the left lead to. */
  const box = (
    from: readonly Point[],
    x: number,
    y: number,
    of: typeof node,
  ) => {
    wires.push(...from.map((start) => ({ from: start, to: { x, y } })));
    return { x, y: y - of.height / 2, width: of.width, height: of.height };
  };

  const line = (after: string, x: number, y: number, button = x) => {
    slots.push({
      ...{ after, x: x - LineWidth / 2, y: y - node.height / 2 },
      ...{ width: LineWidth, height: node.height },
    });
    // After the last step is the place for the next one.
    if (after !== last) between.push({ after, x: button, y });
  };

  /**
   * The start of a branch. Where splits start in splits their starts lie on one
   * wire, so the outer ones are further from the step.
   */
  const startLine = ({ id, steps }: Branch, x: number, y: number) => {
    const splits = startsIn(steps);
    line(id, x - gap.x * (1 / 4 + splits / (splits + 1) / 2), y);
  };

  /** Put steps along a line. Answers with where the wire goes on from. */
  const place = (
    steps: Graph,
    left: number,
    y: number,
    start: Point,
  ): Point => {
    let [x, from] = [left, start];
    for (const [index, step] of steps.entries()) {
      if (isSplit(step)) {
        const { width, height } = sizeOf([step], metrics);
        let top = y - height / 2;
        const ends = step.branches.map((branch) => {
          const own = sizeOf(branch.steps, metrics);
          const middle = top + own.height / 2;
          top += own.height + gap.y;
          if (branch.steps.length > 0) {
            startLine(branch, x, middle);
            return place(branch.steps, x, middle, from);
          }
          const { id } = branch;
          const empty = box([from], x, middle, node);
          nodes.push({ ...empty, kind: "branch", id, branch });
          slots.push({ ...empty, after: id });
          return { x: x + node.width, y: middle };
        });
        const at = x + width - joint.width;
        const { id } = step;
        nodes.push({
          ...box(ends, at, y, joint),
          kind: "split",
          id,
          split: step,
        });
        x += width;
      } else {
        const { id } = step;
        nodes.push({
          ...box([from], x, y, node),
          kind: "layer",
          id,
          layer: step,
        });
        x += node.width;
      }
      from = { x, y };
      const following = steps[index + 1];
      // A wire that goes to branches bends, with places of theirs on it.
      const isStraight = following && !isSplit(following);
      line(step.id, x + gap.x / 4, y, x + gap.x / (isStraight ? 2 : 4));
      x += gap.x;
    }
    return from;
  };

  const middle = height / 2;
  nodes.push({ ...box([], 0, middle, joint), kind: "photo", id: "photo" });
  const start = { x: joint.width, y: middle };
  const end = place(graph, joint.width + gap.x, middle, start);
  const next = box([end], end.x + gap.x, middle, metrics.next);
  return {
    ...{ width: next.x + next.width, height },
    ...{ nodes, wires, slots, between, next },
  };
}
