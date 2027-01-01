import type { Control, RenderPlugin } from "@shikanime-studio/images";
import type { Say } from "./messages";
import { placedNumber } from "../lib/edits/grading-points";
import { isMessageKey, useWords } from "./messages";

/** The words for a key, or what a module without translations says itself. */
const sayOr = (t: Say, key: string, own: string): string =>
  isMessageKey(key) ? t(key) : own;

/** How the rendering modules and their settings are called. */
export function moduleWords(t: Say) {
  const group = (name: string) => sayOr(t, `group.${name}`, name);
  return {
    label: ({ id, label }: RenderPlugin) => sayOr(t, `module.${id}`, label),
    hint: ({ id, hint }: RenderPlugin) =>
      hint === undefined ? undefined : sayOr(t, `hint.${id}`, hint),
    param: (plugin: RenderPlugin, param: string) => {
      const number = placedNumber(plugin, param);
      return number === undefined
        ? sayOr(
            t,
            `param.${plugin.id}.${param}`,
            plugin.params[param]?.label ?? param,
          )
        : t("point.number", { number });
    },
    group,
    /** A wheel or a curve, by what it is called in English. */
    control: ({ label }: Control) => sayOr(t, `control.${label}`, label),
  };
}

export const useModuleWords = () => moduleWords(useWords());
