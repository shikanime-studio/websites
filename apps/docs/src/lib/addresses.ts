/** The page that opens the site is the first of its first section. */
const home = "platform";

const opening = /(?:^|\/)index$/;
const complete = /^(?:[a-z][a-z\d+.-]*:|\/|#)/i;
const around = /^\/|\/$|\.md$/g;

/**
 * Where a page stands: `products/fade` for `products/fade/index`, which opens
 * that folder, and `products/fade/technical` for the page in it.
 */
export const pathOf = (id: string): string => id.replace(opening, "");

/** The address of the page at a path, as Cloudflare serves it. */
export const addressOf = (path: string): string =>
  path === home ? "/" : `/${path}/`;

/**
 * Where a link written in a page leads. Pages link to each other from file to
 * file, with or without the `.md`: `../services/inference.md`.
 */
export function resolveLink(id: string, link: string): string {
  if (complete.test(link)) return link;
  const { pathname, hash } = new URL(link, `https://docs.test/${id}`);
  const path = pathOf(pathname.replace(around, ""));
  return `${path === "" ? "/" : addressOf(path)}${hash}`;
}
