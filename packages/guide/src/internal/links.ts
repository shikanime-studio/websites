import * as Spot from "#guide/spot";

const complete = /^(?:[a-z][a-z\d+.-]*:|[#/])/i;
const ending = /(?:\.[a-z]{2})?\.md$/;
const opening = /(?:^|\/)index$/;
const slash = /^\//;

/** The path of the page in a file: `shoots` for `shoots/index.fr.md`. */
export const pathOf = (file: string): string =>
  file.replace(ending, "").replace(opening, "");

/**
 * Where a link written in a file leads to in the app, which has its guide at
 * `base`. Pages link to each other from file to file, as in
 * `./reference.md#tools`. Anything else is written as a whole address, or as one
 * in the app: `/modules/curve`.
 */
export function resolveLink(base: string, file: string, link: string): string {
  if (complete.test(link)) return link;
  const { pathname, hash } = new URL(link, `https://guide.test/${file}`);
  const path = pathOf(pathname.replace(slash, ""));
  return `${Spot.toAddress(base, { path })}${hash}`;
}

const attributes = (html: string, name: string): string[] =>
  Array.from(
    html.matchAll(new RegExp(`\\s${name}="([^"]*)"`, "g")),
    ([, value = ""]) => value,
  );

/** What there is to lead to, by its address, and the ids of its parts. */
const placesOf = (pages: ReadonlyMap<string, string>) =>
  new Map(
    Array.from(pages, ([address, html]) => [
      address,
      new Set(attributes(html, "id")),
    ]),
  );

const isBelow = (bases: readonly string[], pathname: string) =>
  bases.some((base) => pathname === base || pathname.startsWith(`${base}/`));

/**
 * The links that lead nowhere, given the HTML of every page by its address: to a
 * page that there is not, or to a part that the page does not have. Those to
 * what is not below one of the `bases`, such as a picture, are not looked at.
 */
export function brokenLinks(
  bases: readonly string[],
  pages: ReadonlyMap<string, string>,
  /** The address of the one whose links to follow, or those of all. */
  only?: string,
): string[] {
  const places = placesOf(pages);
  return [...pages].flatMap(([address, html]) => {
    if (only !== undefined && address !== only) return [];
    const here = new URL(address, "https://guide.test");
    return attributes(html, "href")
      .filter((link) => {
        const { origin, pathname, hash } = new URL(link, here);
        if (origin !== here.origin || !isBelow(bases, pathname)) return false;
        const parts = places.get(decodeURIComponent(pathname));
        const part = decodeURIComponent(hash.slice(1));
        return !parts || (part !== "" && !parts.has(part));
      })
      .map((link) => `${address} links to ${link}`);
  });
}
