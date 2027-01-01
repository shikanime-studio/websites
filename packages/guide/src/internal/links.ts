import { Option } from "effect";
import * as Spot from "#guide/spot";

const complete = /^(?:[a-z][a-z\d+.-]*:|#)/i;
const ending = /(?:\.[a-z]{2})?\.md$/;
const opening = /(?:^|\/)index$/;
const slash = /^\//;

/** The path of the page in a file: `shoots` for `shoots/index.fr.md`. */
export const pathOf = (file: string): string =>
  file.replace(ending, "").replace(opening, "");

/**
 * Where a link written in a file leads to in the app, which has its guide at
 * `base`. Pages link to each other from file to file, as in
 * `./reference.md#tools`. Anything else is written as a whole address.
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

/**
 * The links that lead nowhere, given the HTML of every page by its path: to a
 * page that there is not, or to a heading that the page does not have.
 */
export function brokenLinks(
  base: string,
  pages: ReadonlyMap<string, string>,
  /** The one whose links to follow, or those of all. */
  only?: string,
): string[] {
  const parts = new Map(
    Array.from(pages, ([path, html]) => [
      path,
      new Set(attributes(html, "id")),
    ]),
  );
  return [...pages].flatMap(([path, html]) => {
    if (only !== undefined && path !== only) return [];
    const here = new URL(Spot.toAddress(base, { path }), "https://guide.test");
    return attributes(html, "href")
      .filter((link) => {
        const url = new URL(link, here);
        if (url.origin !== here.origin) return false;
        return Option.match(Spot.fromAddress(base, url), {
          // A picture, which has an address of its own.
          onNone: () => false,
          onSome: ({ path: to, part }) => {
            const found = parts.get(to);
            return !found || (part !== undefined && !found.has(part));
          },
        });
      })
      .map((link) => `${path || "The first page"} links to ${link}`);
  });
}
