export interface Placed {
  readonly path: string;
  /** Its place among the pages of its folder. */
  readonly position: number;
}

const parentOf = (path: string): string =>
  path.slice(0, Math.max(0, path.lastIndexOf("/")));

/** The pages right below a path, in order. */
export const pagesBelow = <P extends Placed>(
  pages: readonly P[],
  path: string,
): P[] =>
  pages
    .filter((page) => page.path !== "" && parentOf(page.path) === path)
    .sort(
      (a, b) => a.position - b.position || a.path.localeCompare(b.path, "en"),
    );

/** The page at a path and all below it, in the order they are read. */
export const readingOrder = <P extends Placed>(
  pages: readonly P[],
  path = "",
): P[] => [
  ...pages.filter((page) => page.path === path),
  ...pagesBelow(pages, path).flatMap((page) => readingOrder(pages, page.path)),
];

/** The pages that lead to a path, from the first folder down to itself. */
export const trailOf = <P extends Placed>(
  pages: readonly P[],
  path: string,
): P[] =>
  path === ""
    ? []
    : [
        ...trailOf(pages, parentOf(path)),
        ...pages.filter((page) => page.path === path),
      ];

/** Whether a page is the one at a path, or leads to it. */
export const leadsTo = (page: Pick<Placed, "path">, path: string): boolean =>
  `${path}/`.startsWith(`${page.path}/`);

/** The pages before and after the one at a path, in a list of them. */
export function besides<P extends Pick<Placed, "path">>(
  pages: readonly P[],
  path: string,
) {
  const index = pages.findIndex((page) => page.path === path);
  return index === -1
    ? { before: undefined, after: undefined }
    : { before: pages[index - 1], after: pages[index + 1] };
}
