import type { Control, RenderPlugin } from "@shikanime-studio/images";
import type { Say } from "./messages";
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
    param: ({ id, params }: RenderPlugin, param: string) =>
      sayOr(t, `param.${id}.${param}`, params[param]?.label ?? param),
    group,
    /** A wheel or a curve, by what it is called in English. */
    control: ({ label }: Control) => sayOr(t, `control.${label}`, label),
  };
}

export const useModuleWords = () => moduleWords(useWords());
