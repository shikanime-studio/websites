import type { ModuleSettings } from "@shikanime-studio/images";
import { Record } from "effect";
import { presetLookOf } from "../edits/preset-step";
import { plugins } from "../plugins/plugins";

/** What keeps the settings of a preset from working for everyone. */
export type SettingsFault =
  /** Nothing would change with it. */
  | { readonly _tag: "empty" }
  /** It needs an effect that someone added, or that another Fade has. */
  | { readonly _tag: "unknown"; readonly module: string }
  /** It is about the photo that it was made on. */
  | { readonly _tag: "own"; readonly module: string }
  /** No slider goes there. */
  | {
      readonly _tag: "outside";
      readonly module: string;
      readonly param: string;
    };

const byId = new Map(plugins.map((plugin) => [plugin.id, plugin]));

/** Everything that is wrong with the settings, or nothing. */
export function faultsOfSettings(
  settings: ModuleSettings,
): readonly SettingsFault[] {
  const modules = Object.entries(settings);
  const kept = presetLookOf(settings);
  if (modules.every(([, params]) => Record.size(params) === 0)) {
    return [{ _tag: "empty" }];
  }
  return modules.flatMap(([module, params]): readonly SettingsFault[] => {
    const plugin = byId.get(module);
    if (!plugin) return [{ _tag: "unknown", module }];
    if (!Object.hasOwn(kept, module)) return [{ _tag: "own", module }];
    return Object.entries(params).flatMap(([param, value]) => {
      const spec = Object.hasOwn(plugin.params, param)
        ? plugin.params[param]
        : undefined;
      const isInside = spec && value >= spec.min && value <= spec.max;
      return isInside ? [] : [{ _tag: "outside", module, param }];
    });
  });
}
