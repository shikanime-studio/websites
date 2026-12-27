/** What the sidebar knows of a page. */
export interface Page {
  /** Where it stands, such as `products/fade/technical`. */
  path: string;
  label: string;
  position: number;
}

const parentOf = (path: string): string =>
  path.slice(0, Math.max(0, path.lastIndexOf("/")));

/** The pages right below a path, in order. */
export const pagesBelow = (pages: readonly Page[], path: string): Page[] =>
  pages
    .filter((page) => page.path !== "" && parentOf(page.path) === path)
    .toSorted(
      (a, b) => a.position - b.position || a.path.localeCompare(b.path, "en"),
    );

/** The page at a path and all below it, in the order they are read. */
export const readingOrder = (pages: readonly Page[], path: string): Page[] => [
  ...pages.filter((page) => page.path === path),
  ...pagesBelow(pages, path).flatMap((page) => readingOrder(pages, page.path)),
];

/** The pages that lead to a path, from its section down to itself. */
export const trailOf = (pages: readonly Page[], path: string): Page[] =>
  path === ""
    ? []
    : [
        ...trailOf(pages, parentOf(path)),
        ...pages.filter((page) => page.path === path),
      ];

/** Whether a page is the one at a path, or leads to it. */
export const leadsTo = (page: Page, path: string): boolean =>
  `${path}/`.startsWith(`${page.path}/`);

/** The pages to read before and after one, in its section. */
export function neighborsOf(pages: readonly Page[], path: string) {
  const [section = path] = path.split("/");
  const order = readingOrder(pages, section);
  const index = order.findIndex((page) => page.path === path);
  return {
    previous: index > 0 ? order[index - 1] : undefined,
    next: index < 0 ? undefined : order[index + 1],
  };
}
