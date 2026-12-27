import type { Graph } from "./graph/graph";
import type { RenderPlugin } from "./plugin";

/** What to draw, and with which plugins. */
export interface Chosen {
  readonly graph: Graph;
  readonly plugins: readonly RenderPlugin[];
}

/**
 * Draw as if only these plugins were there. What a graph asks of others is left
 * out of what is drawn, and stays in the edits, which are not touched. The
 * places in `overlaysOf` stay the same.
 */
export function choosePlugins(
  graph: Graph,
  plugins: readonly RenderPlugin[],
  ids: readonly string[] | undefined,
): Chosen {
  if (!ids) return { graph, plugins };
  const chosen = plugins.filter(({ id }) => ids.includes(id));
  if (chosen.length === plugins.length) return { graph, plugins };
  const only = (steps: Graph): Graph =>
    steps.map((step) =>
      "branches" in step
        ? { ...step, branches: step.branches.map(only) }
        : {
            ...step,
            modules: Object.fromEntries(
              Object.entries(step.modules).filter(([id]) => ids.includes(id)),
            ),
          },
    );
  return { graph: only(graph), plugins: chosen };
}
