import type { Language } from "@shikanime-studio/design/i18n";
import type { AddedEffect } from "@shikanime-studio/images";
import type { Module } from "../plugins/modules";

/** What the author of a module tells of it. */

interface Declared {
  readonly guide?: string | undefined;
  readonly hint?: string | undefined;
}

/** What its own code says, where that is there to read. */
function declaredBy(
  module: Module,
  effect: AddedEffect | null,
): Declared | undefined {
  switch (module._tag) {
    case "action":
      return module.action.declaration;
    case "live":
      return module.live.declaration;
    default:
      return effect?.declaration;
  }
}

/** What the marketplace has of it, in the language or else in English. */
function listedGuide(module: Module, language: Language): string | undefined {
  const guide = "listed" in module ? module.listed?.guide : undefined;
  return guide?.[language] ?? guide?.en;
}

/** One for each line with something on it. */
const paragraphsOf = (text: string): readonly string[] =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");

interface Telling {
  readonly module: Module;
  /** What its page says that it does. */
  readonly about: string | undefined;
  /** What the module is, for one that draws. */
  readonly effect: AddedEffect | null;
  readonly language: Language;
}

/**
 * What the author of a module wrote about how to use it, a paragraph at a time,
 * and what it does, where its page doesn't say so. It is from people whom nobody
 * here knows, so it is only ever shown as plain text.
 */
export function toldOf({
  module,
  about,
  effect,
  language,
}: Telling): readonly string[] {
  const declared = declaredBy(module, effect);
  const guide = declared?.guide ?? listedGuide(module, language);
  const told = [about === undefined ? declared?.hint : undefined, guide]
    .filter((text) => text !== undefined)
    .flatMap(paragraphsOf);
  const said = new Set(paragraphsOf(about ?? ""));
  return [...new Set(told)].filter((paragraph) => !said.has(paragraph));
}
