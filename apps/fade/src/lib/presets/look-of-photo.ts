import type {
  ModuleSettings,
  ParamSpec,
  RenderPlugin,
} from "@shikanime-studio/images";
import type { Graph, Layer } from "../edits/edit-graph";
import { isMasked, isSplit } from "../edits/edit-graph";
import { globalLayer } from "../edits/edits";
import { presetLookOf } from "../edits/preset-step";
import { pieceOf } from "../edits/transactions";
import { findPlugin } from "../plugins/plugins";

/**
 * What was done to a whole photo, as one preset for others. Steps with a mask
 * and splits are of this photo, and so are its crop, its lens and what was
 * healed.
 */

/** Which parameters say where something is, and not how much of it there is. */
const placesOf = ({ controls = [] }: RenderPlugin): ReadonlySet<string> =>
  new Set(
    controls.flatMap((control) => {
      switch (control.kind) {
        case "wheel":
          return [control.hue, ...(control.place ? [control.place] : [])];
        case "points":
          return [
            ...control.points.flatMap(({ x, y }) => [x, y]),
            ...control.over.points.map(({ place }) => place),
          ];
        case "curve":
          return [
            ...control.points.map(({ place }) => place),
            ...control.added.map(({ x }) => x),
          ];
        default:
          return [];
      }
    }),
  );

/** Within the range, and without what adding up left far behind the point. */
const within = ({ min, max }: ParamSpec, value: number): number =>
  Number(Math.min(max, Math.max(min, value)).toFixed(4));

/** Without the sliders that are where they do nothing. */
const withoutUsual = (look: ModuleSettings): ModuleSettings =>
  Object.fromEntries(
    Object.entries(look).flatMap(([id, settings]) => {
      const params = findPlugin(id)?.params ?? {};
      const kept = Object.entries(settings).filter(
        ([param, value]) => value !== params[param]?.default,
      );
      return kept.length > 0 ? [[id, Object.fromEntries(kept)]] : [];
    }),
  );

/**
 * The same slider in two steps adds up, each as much as its step shows. Of a
 * wheel or a curve, which is moved as one, the last one counts.
 */
export function lookOfPhoto(graph: Graph): ModuleSettings {
  const look: Record<string, Record<string, number>> = {};
  for (const step of graph) {
    if (isSplit(step) || isMasked(step) || !step.visible) continue;
    for (const [id, settings] of Object.entries(presetLookOf(step.modules))) {
      const plugin = findPlugin(id);
      if (!plugin) continue;
      const places = placesOf(plugin);
      const before = look[id] ?? {};
      const after = Object.entries(settings).flatMap(([param, value]) => {
        const spec = plugin.params[param];
        if (!spec) return [];
        if (places.has(param)) return [[param, value] as const];
        const isAlone = pieceOf(plugin, param).params.length === 1;
        const from = isAlone ? before[param] : undefined;
        const more = (value - spec.default) * step.opacity;
        const sum = within(spec, (from ?? spec.default) + more);
        return [[param, sum] as const];
      });
      look[id] = { ...before, ...Object.fromEntries(after) };
    }
  }
  return withoutUsual(look);
}

/**
 * What the sliders of a module say of a step and a preset together. Where the
 * preset does nothing with the module, they stay as they are.
 */
export function lookWith(
  module: string,
  own: ModuleSettings[string],
  preset: Layer,
): ModuleSettings[string] {
  if (!preset.visible || !(module in presetLookOf(preset.modules))) return own;
  const step = { ...globalLayer, modules: { [module]: own } };
  return lookOfPhoto([step, preset])[module] ?? {};
}
