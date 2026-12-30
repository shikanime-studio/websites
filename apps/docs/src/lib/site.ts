/** The site, as search engines and shared links name it. */
export const docsSite = {
  site: "https://docs.shikanime.studio",
  name: "Shikanime Studio Docs",
  description: "The products of Shikanime Studio and what they run on",
  language: "en",
} as const;

/** The page that Cloudflare shows at an address that has none. */
export const lostPage = "/404.html";

/** Where search engines find the list of all pages. */
export const sitemapPage = "/sitemap-index.xml";
