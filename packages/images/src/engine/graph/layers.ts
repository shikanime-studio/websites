import type { RenderPlugin } from "../plugin";
import type { Graph } from "./graph";
import { overlaysOf } from "./graph";
import { planSteps } from "./plan";

/**
 * A graph as pictures that lie on each other, for programs that know layers but
 * not what the steps do.
 */
export interface DrawnLayer {
  /** How many steps of the graph it takes: none for the photo as it was. */
  readonly upTo: number;
  /**
   * A `whole` layer is the photo with all steps up to there. A `part` is its
   * last step alone, at full strength, with a mask for where that shows.
   */
  readonly kind: "whole" | "part";
  /** How much of it shows over those below. */
  readonly opacity: number;
}

/**
 * The layers of a graph, from the lowest. A step that changes no pixel by
 * itself, such as a crop, has none. `changesIn` counts what bends the photo in
 * some steps, and what covers parts of it: that and healing are done to the photo
 * below all steps, so they change every pixel above.
 */
export function layersOf(
  graph: Graph,
  plugins: readonly RenderPlugin[],
  changesIn: (steps: Graph) => number,
): readonly DrawnLayer[] {
  const layers: DrawnLayer[] = [{ upTo: 0, kind: "whole", opacity: 1 }];
  for (const [index, step] of graph.entries()) {
    const before = graph.slice(0, index);
    const upTo = index + 1;
    const isBelow =
      overlaysOf([step]).some(({ spots = [] }) => spots.length > 0) ||
      changesIn(graph.slice(0, upTo)) !== changesIn(before);
    if (!isBelow && planSteps([step], plugins).length === 0) continue;
    const isWhole =
      isBelow ||
      "branches" in step ||
      (step.mask.kind === "all" && !step.range && step.opacity === 1);
    layers.push(
      isWhole
        ? { upTo, kind: "whole", opacity: 1 }
        : { upTo, kind: "part", opacity: step.opacity },
    );
  }
  return layers;
}
