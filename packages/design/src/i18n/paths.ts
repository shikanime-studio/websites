import type { Language } from "./languages";
import { languageInCookie } from "./cookie";
import {
  acceptedTags,
  defaultLanguage,
  firstLanguage,
  languages,
} from "./languages";

/*
 * A site whose pages are written ahead of time has them at one address for
 * each language: `/page/` in the default one, `/fr/page/` in French.
 */

const segments = (path: string) => path.split("/").filter(Boolean);

const isLanguage = (text: string | undefined): text is Language =>
  languages.some(({ code }) => code === text);

/** The language a page is written in, by its address, if it says so. */
export function languageOfPath(path: string): Language | undefined {
  const [first] = segments(path);
  return isLanguage(first) ? first : undefined;
}

/** The address of the same page in another language. */
export function pathIn(language: Language, path: string): string {
  const [first, ...rest] = segments(path);
  const page = isLanguage(first) ? rest : segments(path);
  const address = [
    ...(language === defaultLanguage ? [] : [language]),
    ...page,
  ].join("/");
  return address === "" ? "/" : `/${address}/`;
}

/**
 * The language for a page that is written when it is asked for: that of its
 * address, else the one chosen in any app, else the first one the browser asks
 * for that the studio speaks.
 */
export function requestLanguage(path: string, headers: Headers): Language {
  return (
    languageOfPath(path) ??
    languageInCookie(headers.get("cookie") ?? "") ??
    firstLanguage(acceptedTags(headers.get("accept-language") ?? "")) ??
    defaultLanguage
  );
}

/** What `getStaticPaths` of a page under `[...language]` gives back. */
export function languagePages() {
  return languages.map(({ code }) => ({
    params: { language: code === defaultLanguage ? undefined : code },
    props: { language: code },
  }));
}
