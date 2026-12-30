import { canonicalAddress } from "@shikanime-studio/design/search/page-tags";

export interface SitemapPage {
  readonly path: string;
  /** When what it says last changed, if that is known. */
  readonly updatedAt?: Date;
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

/** The pages that search engines may show, for an app whose pages change. */
export function sitemap(site: string, pages: readonly SitemapPage[]): string {
  const urls = pages.map(({ path, updatedAt }) => {
    const changed = updatedAt
      ? `<lastmod>${updatedAt.toISOString()}</lastmod>`
      : "";
    return `<url><loc>${escaped(canonicalAddress(site, path))}</loc>${changed}</url>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
  ].join("\n");
}
