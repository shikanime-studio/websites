import type { PassPlugin, RenderPlugin } from "../plugin";
import type { BlendMode, Graph } from "./graph";
import { isActive } from "../plugin";
import { overlaysOf } from "./graph";

/**
 * How a graph of overlays becomes GPU passes. Neighbouring overlays that only
 * use color plugins are drawn together. An overlay that needs the whole image
 * is drawn aside, then laid over what is below it through its mask. Numbers are
 * places in `overlaysOf(graph)`.
 */
export type Step =
  | { readonly kind: "color"; readonly from: number; readonly to: number }
  | {
      readonly kind: "passes";
      readonly index: number;
      readonly plugins: readonly PassPlugin[];
    }
  | {
      readonly kind: "split";
      readonly blend: BlendMode;
      readonly opacity: number;
      /** Those that change nothing are empty. */
      readonly branches: ReadonlyArray<readonly Step[]>;
    };

export function planSteps(
  graph: Graph,
  plugins: readonly RenderPlugin[],
  first = 0,
): Step[] {
  const passPlugins = plugins.filter((plugin) => plugin.kind === "pass");
  const drawing = plugins.filter(
    (plugin) => plugin.kind === "color" || plugin.kind === "pass",
  );
  const steps: Step[] = [];
  let next = first;
  for (const step of graph) {
    if ("branches" in step) {
      const { blend, opacity } = step;
      const branches = step.branches.map((branch) => {
        const planned = planSteps(branch, plugins, next);
        next += overlaysOf(branch).length;
        return planned;
      });
      if (opacity > 0 && branches.some((branch) => branch.length > 0)) {
        steps.push({ kind: "split", blend, opacity, branches });
      }
      continue;
    }
    const index = next++;
    if (step.opacity === 0) continue;
    const active = drawing.filter((plugin) => isActive(plugin, step.modules));
    if (active.length === 0) continue;
    const passes = passPlugins.filter((plugin) => active.includes(plugin));
    if (passes.length > 0) {
      steps.push({ kind: "passes", index, plugins: passes });
      continue;
    }
    const last = steps.at(-1);
    if (last?.kind === "color" && last.to === index) {
      steps[steps.length - 1] = { ...last, to: index + 1 };
    } else {
      steps.push({ kind: "color", from: index, to: index + 1 });
    }
  }
  return steps;
}

/** The size that fits in a square of `longEdge`, never larger than the photo. */
export function fitSize(
  width: number,
  height: number,
  longEdge: number,
): { width: number; height: number } {
  const scale = Math.min(1, longEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
