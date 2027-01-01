import type { NamedSteps } from "@shikanime-studio/images/worker";
import type { Graph } from "../edits/edit-graph";
import { isSplit } from "../edits/edit-graph";

/** As steps are, it is saved with an English name. */
const Original = "Original";

/** What a TIFF calls its layers: those that are drawn, and not what is hidden. */
export const namedSteps = (graph: Graph): NamedSteps => ({
  original: Original,
  names: graph
    .filter(({ visible }) => visible)
    .flatMap((step) => [
      step.name,
      // What a preset does to people is drawn as layers of its own.
      ...(isSplit(step) ? [] : (step.people ?? [])).map(
        ({ name }) => `${step.name}, ${name}`,
      ),
    ]),
});
