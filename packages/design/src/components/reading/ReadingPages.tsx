import type { ReadingGroup, ReadingPage } from "./reading";
import { useEffect, useRef } from "react";
import { RouterLink } from "../../router/RouterLink";
import { closeList } from "./close-list";
import { listIds } from "./reading";

/** Moves the list, and nothing else, until the open page is in it. */
function showCurrent(list: HTMLElement | null) {
  const link = list?.querySelector("[aria-current]");
  if (!list || !link) return;
  const [box, row] = [
    list.getBoundingClientRect(),
    link.getBoundingClientRect(),
  ];
  if (row.top >= box.top && row.bottom <= box.bottom) return;
  list.scrollTop += row.top - box.top - box.height / 2;
}

/** All pages, under what they are about. */
export function ReadingPages({
  label,
  groups,
  current,
}: {
  label: string;
  groups: readonly ReadingGroup[];
  current: string;
}) {
  const listRef = useRef<HTMLElement>(null);
  useEffect(() => showCurrent(listRef.current), [current]);
  return (
    // The links in it are what is pressed, by mouse and by keyboard.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <nav
      aria-label={label}
      className="studio-reading__side studio-reading__side--pages"
      id={listIds.pages}
      onClick={closeList}
      onToggle={() => showCurrent(listRef.current)}
      popover="auto"
      ref={listRef}
    >
      {groups.map(({ name, pages }) => (
        <section aria-label={name} key={pages[0]?.href}>
          {name ? (
            <p className="studio-label studio-reading__group">{name}</p>
          ) : null}
          <PageList current={current} pages={pages} />
        </section>
      ))}
    </nav>
  );
}

function PageList({
  pages,
  current,
}: {
  pages: readonly ReadingPage[];
  current: string;
}) {
  return (
    <ul className="studio-reading__list">
      {pages.map(({ href, label, below = [] }) => (
        <li key={href}>
          <RouterLink
            aria-current={href === current ? "page" : undefined}
            className="studio-reading__link"
            href={href}
          >
            {label}
          </RouterLink>
          {below.length > 0 ? (
            <PageList current={current} pages={below} />
          ) : null}
        </li>
      ))}
    </ul>
  );
}
