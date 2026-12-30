import type { Language } from "../i18n/languages";
import { studioSite } from "../apps";
import { canonicalAddress } from "./page-tags";

type Json =
  | string
  | number
  | readonly Json[]
  | { readonly [name: string]: Json };

/** What a page is about, in the words of schema.org. */
export interface LinkedData {
  readonly "@context": "https://schema.org";
  readonly "@type": string;
  readonly [property: string]: Json;
}

const context = "https://schema.org";

/** The same id on every site, so that all of them name one studio. */
const studio = {
  "@type": "Organization",
  "@id": `${studioSite.href}/#studio`,
  name: studioSite.name,
  url: `${studioSite.href}/`,
} as const;

/** The studio itself, for its own front page. */
export const studioData = (description: string): LinkedData => ({
  "@context": context,
  ...studio,
  description,
  logo: `${studioSite.href}/icon-512.png`,
  sameAs: ["https://github.com/shikanime-studio"],
});

/** The name of a site, for its front page. Google writes it over a result. */
export const siteData = (site: {
  readonly site: string;
  readonly name: string;
  readonly description: string;
  readonly language: Language;
}): LinkedData => ({
  "@context": context,
  "@type": "WebSite",
  name: site.name,
  url: canonicalAddress(site.site, "/"),
  description: site.description,
  inLanguage: site.language,
  publisher: studio,
});

/** The pages on the way to one, from the top, itself included. */
export const trailData = (
  site: string,
  trail: readonly { readonly path: string; readonly label: string }[],
): LinkedData => ({
  "@context": context,
  "@type": "BreadcrumbList",
  itemListElement: trail.map(({ path, label }, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: label,
    item: canonicalAddress(site, path),
  })),
});

/** As the text of a script, which nothing in it can end early. */
export const linkedDataText = (data: LinkedData): string =>
  JSON.stringify(data).replaceAll("<", String.raw`\u003c`);
