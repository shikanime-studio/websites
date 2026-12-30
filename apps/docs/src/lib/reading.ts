import type {
  ReadingGroup,
  ReadingPage,
  StudioPathLevel,
} from "@shikanime-studio/design";
import type { DocsPage } from "./pages";
import {
  besides,
  leadsTo,
  pagesBelow,
  readingOrder,
} from "@shikanime-studio/guide/order";
import { addressOf } from "./addresses";
import { docsPages } from "./pages";
import { namedTrailOf } from "./trail";

const sectionOf = (path: string): string => path.split("/", 1)[0] ?? path;

/** A page in the list, with those below it while it leads to `current`. */
const listed = (page: DocsPage, current: string): ReadingPage => ({
  href: addressOf(page.path),
  label: page.label,
  below:
    page.path.includes("/") && leadsTo(page, current)
      ? pagesBelow(docsPages, page.path).map((each) => listed(each, current))
      : [],
});

/** The pages of the section that a page is in. */
export function sectionPages(current: string): ReadingGroup[] {
  const section = sectionOf(current);
  return [
    {
      pages: [
        ...docsPages.filter(({ path }) => path === section),
        ...pagesBelow(docsPages, section),
      ].map((page) => listed(page, current)),
    },
  ];
}

/** The pages that lead to one, its section first. */
export const above = (current: string): StudioPathLevel[] =>
  namedTrailOf(docsPages, current)
    .slice(0, -1)
    .map(({ path, label }) => ({ href: addressOf(path), label }));

/** The pages to read before and after one, in its section. */
export function around(current: string) {
  const order = readingOrder(docsPages, sectionOf(current));
  const { before, after } = besides(order, current);
  const shown = (page: DocsPage | undefined): ReadingPage | undefined =>
    page && { href: addressOf(page.path), label: page.label };
  return { before: shown(before), after: shown(after) };
}
