import type { Branch, Graph, Layer, Split } from "./edit-graph";
import { isSplit } from "./edit-graph";

/** Where the steps of an edit are drawn, from left to right, and their wires. */

export interface Metrics {
  /** An overlay, or a branch with nothing in it. */
  readonly node: { readonly width: number; readonly height: number };
  /** The start of the graph, and where branches are blended. */
  readonly joint: { readonly width: number; readonly height: number };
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

interface Point {
  readonly x: number;
  readonly y: number;
}

/** From the right side of a node to the left side of another. */
export interface Wire {
  readonly from: Point;
  readonly to: Point;
}

export interface GraphLayout {
  readonly width: number;
  readonly height: number;
  readonly nodes: readonly PlacedNode[];
  readonly wires: readonly Wire[];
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

export function layoutGraph(graph: Graph, metrics: Metrics): GraphLayout {
  const { node, joint, gap } = metrics;
  const nodes: PlacedNode[] = [];
  const wires: Wire[] = [];
  const size = sizeOf(graph, metrics);
  const height = Math.max(size.height, joint.height);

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

  /** Put steps along a line. Answers with where the wire goes on from. */
  const place = (
    steps: Graph,
    left: number,
    y: number,
    start: Point,
  ): Point => {
    let [x, from] = [left, start];
    for (const step of steps) {
      if (isSplit(step)) {
        const { width, height } = sizeOf([step], metrics);
        let top = y - height / 2;
        const ends = step.branches.map((branch) => {
          const own = sizeOf(branch.steps, metrics);
          const middle = top + own.height / 2;
          top += own.height + gap.y;
          if (branch.steps.length > 0) {
            return place(branch.steps, x, middle, from);
          }
          const { id } = branch;
          nodes.push({
            ...box([from], x, middle, node),
            kind: "branch",
            id,
            branch,
          });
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
      x += gap.x;
    }
    return from;
  };

  const middle = height / 2;
  nodes.push({ ...box([], 0, middle, joint), kind: "photo", id: "photo" });
  const start = { x: joint.width, y: middle };
  const end = place(graph, joint.width + gap.x, middle, start);
  return { width: end.x, height, nodes, wires };
}
