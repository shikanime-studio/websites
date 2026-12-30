import type { LinkedData } from "@shikanime-studio/design/search/linked-data";
import type { PublicPage } from "@shikanime-studio/design/search/page-tags";
import {
  linkedDataText,
  siteData,
} from "@shikanime-studio/design/search/linked-data";
import {
  canonicalAddress,
  foundPage,
  hiddenPage,
  pageTags,
  sharedTags,
} from "@shikanime-studio/design/search/page-tags";

/**
 * The `head` of a route that search engines may show. The root of an app hides
 * every page with `hiddenPage`, and this takes the place of it, so a page that
 * nobody thought about stays out.
 */
export function publicPage(
  page: PublicPage & {
    /** What the page is about, for the results that show more than words. */
    readonly data?: readonly LinkedData[];
  },
) {
  return {
    meta: [{ title: page.title }, foundPage, ...pageTags(page)],
    links: [{ rel: "canonical", href: canonicalAddress(page.site, page.path) }],
    scripts: (page.data ?? []).map((each) => ({
      type: "application/ld+json",
      children: linkedDataText(each),
    })),
  };
}

/**
 * The `meta` of the root of an app: no page may be found until it says so, and
 * a link to any of them, sent to a friend, shows which app it opens.
 */
export const hiddenPages = (app: Omit<PublicPage, "path">) => [
  hiddenPage,
  ...sharedTags(app),
];

/** `publicPage` for the front page of an app, which also names the app. */
export const publicHome = (page: Omit<PublicPage, "path">) =>
  publicPage({ ...page, path: "/", data: [siteData(page)] });
