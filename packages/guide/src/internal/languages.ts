import type { ModuleGuides, Page, Written } from "../page";
import { Option } from "effect";

/** What a page is written in first. */
export const firstLanguage = "en";

const translation = /\.([a-z]{2})\.md$/;

/** The language of the page in a file: `fr` for `tools/light.fr.md`. */
export const languageOf = (file: string): string =>
  translation.exec(file)?.[1] ?? firstLanguage;

/** The file that one is a translation of, or itself. */
export const writtenFirst = (file: string): string =>
  file.replace(translation, ".md");

/** Translations of a page that isn't there, which nobody could open. */
export const withoutFirst = (files: readonly string[]): readonly string[] =>
  files.filter((file) => !files.includes(writtenFirst(file)));

/** A page in a language, or in English where it isn't there in that one. */
export function inLanguage(
  { path, translations, ...first }: Written,
  language: string,
): Page {
  const told = Object.hasOwn(translations, language)
    ? translations[language]
    : undefined;
  return told
    ? { path, language, ...told }
    : { path, language: firstLanguage, ...first };
}

/** The same for the guide of a module, where it has one. */
export function guideIn(
  guides: ModuleGuides,
  module: string,
  language: string,
) {
  const loads = Object.hasOwn(guides, module) ? guides[module] : undefined;
  const code =
    loads && Object.hasOwn(loads, language) ? language : firstLanguage;
  const load = loads?.[code];
  return load ? Option.some({ language: code, load }) : Option.none();
}
