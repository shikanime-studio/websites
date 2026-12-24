import type { Overlay } from "./overlay";
import type { PassPlugin, RenderPlugin } from "./plugin";
import { isActive } from "./plugin";

/**
 * How a stack of overlays becomes GPU passes. Neighbouring overlays that only
 * use color plugins are drawn together. An overlay that needs the whole image
 * is drawn aside, then laid over what is below it through its mask.
 */
export type Step =
  | { readonly kind: "color"; readonly from: number; readonly to: number }
  | {
      readonly kind: "passes";
      readonly index: number;
      readonly plugins: readonly PassPlugin[];
    };

export function planSteps(
  overlays: readonly Overlay[],
  plugins: readonly RenderPlugin[],
): Step[] {
  const passPlugins = plugins.filter((plugin) => plugin.kind === "pass");
  const drawing = plugins.filter(
    (plugin) => plugin.kind === "color" || plugin.kind === "pass",
  );
  const steps: Step[] = [];
  overlays.forEach(({ modules, opacity }, index) => {
    if (opacity === 0) return;
    const active = drawing.filter((plugin) => isActive(plugin, modules));
    if (active.length === 0) return;
    const passes = passPlugins.filter((plugin) => active.includes(plugin));
    if (passes.length > 0) {
      steps.push({ kind: "passes", index, plugins: passes });
      return;
    }
    const last = steps.at(-1);
    if (last?.kind === "color" && last.to === index) {
      steps[steps.length - 1] = { ...last, to: index + 1 };
    } else {
      steps.push({ kind: "color", from: index, to: index + 1 });
    }
  });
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
