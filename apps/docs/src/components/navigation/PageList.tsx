import type { Page } from "../../lib/navigation";
import { RouterLink } from "@shikanime-studio/design/router";
import { addressOf } from "../../lib/addresses";
import { leadsTo, pagesBelow } from "../../lib/navigation";

/** Pages, and below each the ones that it is the way to. */
export function PageList({
  pages,
  list,
  current,
}: {
  pages: readonly Page[];
  /** The pages to list. Those below one show while it leads to `current`. */
  list: readonly Page[];
  /** The path of the page on show. */
  current: string;
}) {
  return (
    <ul className="pages">
      {list.map((page) => {
        const below =
          page.path.includes("/") && leadsTo(page, current)
            ? pagesBelow(pages, page.path)
            : [];
        return (
          <li key={page.path}>
            <RouterLink
              aria-current={page.path === current ? "page" : undefined}
              className="pages__link"
              href={addressOf(page.path)}
            >
              {page.label}
            </RouterLink>
            {below.length > 0 ? (
              <PageList current={current} list={below} pages={pages} />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
