import type { Page, Written } from "../page";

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
