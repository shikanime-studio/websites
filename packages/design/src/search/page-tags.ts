import type { Language } from "../i18n/languages";
import { formattingTag, languages } from "../i18n/languages";
import { sharingPicture } from "./sharing-picture";

/** A page that search engines may show, and that people share. */
export interface PublicPage {
  /** Where the site lives, without a slash at its end. */
  readonly site: string;
  /** The address on that site. What comes after `?` or `#` is left out. */
  readonly path: string;
  /** The name of the site: "Reiya". */
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly language: Language;
}

export type MetaTag =
  | { readonly name: string; readonly content: string }
  | { readonly property: string; readonly content: string };

/** Open Graph writes `en_GB` where a browser writes `en-GB`. */
const localeOf = (language: Language) =>
  formattingTag[language].replace("-", "_");

/**
 * The one address of a page, whatever it was opened with, so that a search
 * engine does not take a filter or an open window for another page.
 */
export function canonicalAddress(site: string, path: string): string {
  const { origin, pathname } = new URL(path, site);
  return `${origin}${pathname}`;
}

/** What a shared link shows, of a hidden page too. */
export function sharedTags(
  page: Omit<PublicPage, "path">,
  others = false,
): MetaTag[] {
  return [
    { name: "description", content: page.description },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: page.name },
    { property: "og:title", content: page.title },
    { property: "og:description", content: page.description },
    {
      property: "og:image",
      content: canonicalAddress(page.site, sharingPicture.path),
    },
    { property: "og:image:type", content: "image/png" },
    { property: "og:image:width", content: String(sharingPicture.width) },
    { property: "og:image:height", content: String(sharingPicture.height) },
    { property: "og:image:alt", content: page.name },
    { property: "og:locale", content: localeOf(page.language) },
    ...(others
      ? languages
          .filter(({ code }) => code !== page.language)
          .map(({ code }) => ({
            property: "og:locale:alternate",
            content: localeOf(code),
          }))
      : []),
    { name: "twitter:card", content: "summary_large_image" },
  ];
}

/** What a public page says of itself, beside its title. */
export const pageTags = (page: PublicPage, others = false): MetaTag[] => [
  ...sharedTags(page, others),
  { property: "og:url", content: canonicalAddress(page.site, page.path) },
];

/**
 * For a page that is behind a sign-in, or whose link is the key to it. It is
 * not in `robots.txt`: what may not be read can't say this either.
 */
export const hiddenPage = {
  name: "robots",
  content: "noindex, nofollow",
} as const satisfies MetaTag;

/** The same for a file, which has no head. */
export const hiddenFile = { "x-robots-tag": "noindex, nofollow" } as const;

/** For a page that may be found, with a picture and as many words as fit. */
export const foundPage = {
  name: "robots",
  content: "index, follow, max-image-preview:large, max-snippet:-1",
} as const satisfies MetaTag;
