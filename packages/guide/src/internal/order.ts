export interface Placed {
  readonly path: string;
  /** Its place among the pages of its folder. */
  readonly position: number;
}

const parentOf = (path: string): string =>
  path.slice(0, Math.max(0, path.lastIndexOf("/")));

/** The page at a path and all below it, in the order they are read. */
export function readingOrder<P extends Placed>(
  pages: readonly P[],
  path = "",
): P[] {
  const below = pages
    .filter((page) => page.path !== "" && parentOf(page.path) === path)
    .sort(
      (a, b) => a.position - b.position || a.path.localeCompare(b.path, "en"),
    );
  return [
    ...pages.filter((page) => page.path === path),
    ...below.flatMap((page) => readingOrder(pages, page.path)),
  ];
}
