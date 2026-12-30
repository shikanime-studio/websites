import type { ModuleTag } from "../../lib/plugins/module-tags";
import type { ModuleWords } from "../../lib/plugins/modules";
import { useState } from "react";
import { findModules } from "../../lib/plugins/modules";

/**
 * What a search finds. One that is added or switched here stays where it is
 * until something else is asked, also when its tags no longer fit.
 */
export function useFoundModules<Words extends ModuleWords>(
  modules: readonly Words[],
  asked: { readonly find: string; readonly tags: readonly ModuleTag[] },
): readonly Words[] {
  const question = JSON.stringify([asked.find, asked.tags]);
  const [stays, setStays] = useState<{
    readonly question: string;
    readonly ids: readonly string[];
  }>({ question, ids: [] });
  const before = stays.question === question ? stays.ids : [];
  const found = findModules(modules, asked).map(({ module }) => module.id);
  const more = found.filter((id) => !before.includes(id));
  const ids = [...before, ...more];
  if (stays.question !== question || more.length > 0) {
    setStays({ question, ids });
  }
  return modules.filter(({ module }) => ids.includes(module.id));
}
