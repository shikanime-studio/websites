import type { NamedSteps } from "@shikanime-studio/images/worker";
import type { Graph } from "../edits/edit-graph";

/** As steps are, it is saved with an English name. */
const Original = "Original";

/** What a TIFF calls its layers: those that are drawn, and not what is hidden. */
export const namedSteps = (graph: Graph): NamedSteps => ({
  original: Original,
  names: graph.filter(({ visible }) => visible).map(({ name }) => name),
});
