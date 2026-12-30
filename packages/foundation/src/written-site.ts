import type { Language } from "@shikanime-studio/design/i18n/languages";
import {
  defaultLanguage,
  languages,
} from "@shikanime-studio/design/i18n/languages";
import { languageOfPath, pathIn } from "@shikanime-studio/design/i18n/paths";
import { sitemap } from "./sitemap";

/** A site whose pages are written when it is built, once in each language. */
export interface WrittenSite {
  /** Where people find it. */
  readonly site: string;
  /** Whether an address has a page, with or without its last slash. */
  readonly has: (path: string) => boolean;
  /**
   * The language to answer an address in: its own, or for one that has no page
   * what the reader `asked` for.
   */
  readonly languageAt: (path: string, asked: () => Language) => Language;
  /** Every page in every language, for search engines. */
  readonly sitemap: () => string;
}

/** The site with `pages`, which are addresses in the default language. */
export function writtenSite(
  site: string,
  pages: readonly string[],
): WrittenSite {
  const written = new Set(
    pages.flatMap((page) => languages.map(({ code }) => pathIn(code, page))),
  );
  const has = (path: string) => written.has(path) || written.has(`${path}/`);
  return {
    site,
    has,
    languageAt: (path, asked) =>
      languageOfPath(path) ?? (has(path) ? defaultLanguage : asked()),
    sitemap: () =>
      sitemap(
        site,
        pages.flatMap((page) => {
          const translations = languages.map(({ code }) => ({
            language: code,
            path: pathIn(code, page),
          }));
          return translations.map(({ path }) => ({ path, translations }));
        }),
      ),
  };
}
