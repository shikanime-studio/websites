import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { Profile } from "./profiles";
import {
  defaultLanguage,
  languages,
} from "@shikanime-studio/design/i18n/languages";
import { languageOfPath, pathIn } from "@shikanime-studio/design/i18n/paths";
import { handles, pageOf, profileOf } from "./profiles";

export const site = "https://links.shikanime.studio";

/** Someone's page, in the language of its address. */
export interface ProfilePage {
  readonly handle: string;
  readonly profile: Profile;
  readonly language: Language;
}

/** The page at an address, with or without its last slash. */
export function pageAt(path: string): ProfilePage | undefined {
  const language = languageOfPath(path) ?? defaultLanguage;
  const handle = handles.find((each) => {
    const page = pathIn(language, pageOf(each));
    return path === page || `${path}/` === page;
  });
  const profile = handle === undefined ? undefined : profileOf(handle);
  return handle === undefined || profile === undefined
    ? undefined
    : { handle, profile, language };
}

/**
 * The language to answer an address in: its own, or for one that has no page
 * what the reader `asked` for.
 */
export const languageAt = (path: string, asked: () => Language): Language =>
  pageAt(path)?.language ?? languageOfPath(path) ?? asked();

/** Every page in every language, for search engines. */
export function sitemap(): string {
  const at = (language: Language, handle: string) =>
    new URL(pathIn(language, pageOf(handle)), site).href;
  const urls = handles.flatMap((handle) => {
    const others = languages.map(
      ({ code }) =>
        `<xhtml:link rel="alternate" hreflang="${code}" href="${at(code, handle)}"/>`,
    );
    return languages.map(
      ({ code }) =>
        `<url><loc>${at(code, handle)}</loc>${others.join("")}</url>`,
    );
  });
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls.join("")}</urlset>`;
}
