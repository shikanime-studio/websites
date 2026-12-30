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

const repository = "https://github.com/shikanime-studio/websites/tree/main";
const readme = /^\/packages\/([^/]+)(?:\/(?:README\.md)?)?$/;
const pages = "/apps/docs/docs/";

/** The id of the page that shows the README of a package. */
export const libraryId = (name: string): string => `products/libraries/${name}`;

/** Where something in the repository is to be read, given its path in it. */
function placeOf(path: string): string {
  const library = readme.exec(path)?.[1];
  if (library) return addressOf(libraryId(library));
  if (!`${path}/`.startsWith(pages)) return `${repository}${path}`;
  const page = pathOf(path.slice(pages.length).replace(around, ""));
  return page === "" ? "/" : addressOf(page);
}

/**
 * Where a link leads that is written in a file of the repository, such as
 * `/packages/foundation/README.md`: to a page of this site, with or without the `.md`,
 * to the page that shows the README of a package, or to a file on GitHub.
 */
export function resolveLink(file: string, link: string): string {
  if (complete.test(link)) return link;
  const { pathname, hash } = new URL(link, `https://docs.test${file}`);
  return `${placeOf(pathname)}${hash}`;
}
