import { canonicalAddress } from "@shikanime-studio/design/search/page-tags";

export interface SitemapPage {
  readonly path: string;
  /** When what it says last changed, if that is known. */
  readonly updatedAt?: Date;
  /** The same page in each language, itself included. */
  readonly translations?: readonly {
    readonly language: string;
    readonly path: string;
  }[];
}

const entities: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

const special = /[&<>"']/g;

const escaped = (text: string) =>
  text.replace(special, (character) => entities[character] ?? character);

/** The pages that search engines may show. */
export function sitemap(site: string, pages: readonly SitemapPage[]): string {
  const at = (path: string) => escaped(canonicalAddress(site, path));
  const urls = pages.map(({ path, updatedAt, translations = [] }) => {
    const changed = updatedAt
      ? `<lastmod>${updatedAt.toISOString()}</lastmod>`
      : "";
    const others = translations.map(
      ({ language, path: other }) =>
        `<xhtml:link rel="alternate" hreflang="${escaped(language)}" href="${at(other)}"/>`,
    );
    return `<url><loc>${at(path)}</loc>${changed}${others.join("")}</url>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    "</urlset>",
  ].join("\n");
}
