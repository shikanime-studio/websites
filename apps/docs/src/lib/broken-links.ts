const inside = /^(?:#|\/(?!\/))/;

const attributes = (html: string, name: string): string[] =>
  Array.from(
    html.matchAll(new RegExp(`\\s${name}="([^"]*)"`, "g")),
    ([, value = ""]) => value,
  );

/**
 * The links between pages that lead nowhere, given the pages by address: to an
 * address without a page, or to a part that the page does not have.
 */
export function brokenLinks(pages: ReadonlyMap<string, string>): string[] {
  const parts = new Map(
    Array.from(pages, ([address, html]) => [
      address,
      new Set(attributes(html, "id")),
    ]),
  );
  return [...pages].flatMap(([address, html]) =>
    [...new Set(attributes(html, "href"))]
      .filter((href) => inside.test(href))
      .filter((href) => {
        const [path, part] = href.split("#", 2);
        // A file, such as the icon or a style sheet.
        if (path && !path.endsWith("/")) return false;
        const found = parts.get(path || address);
        return !found || (part ? !found.has(decodeURIComponent(part)) : false);
      })
      .map((href) => `${address} links to ${href}`),
  );
}
