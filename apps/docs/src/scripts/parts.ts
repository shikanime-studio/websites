/* The part of the page on show is lit, and choosing one closes the list. */
const list = document.querySelector<HTMLElement>("#parts");
const links = Array.from(list?.querySelectorAll("a") ?? []);

const headingOf = (link: HTMLAnchorElement) =>
  document.getElementById(decodeURIComponent(link.hash.slice(1)));

/** The one in the address, when the page ends before it can reach the top. */
function chosen() {
  const { clientHeight, scrollHeight, scrollTop } = document.documentElement;
  if (scrollTop + clientHeight < scrollHeight - 1) return undefined;
  const link = links.find(({ hash }) => hash === location.hash);
  const top = link && headingOf(link)?.getBoundingClientRect().top;
  return top !== undefined && top >= 0 ? link : undefined;
}

function light() {
  const passed = links.filter((link) => {
    const heading = headingOf(link);
    return heading !== null && heading.getBoundingClientRect().top < 160;
  });
  const current = chosen() ?? passed.at(-1);
  for (const link of links) {
    if (link === current) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
}

if (list) {
  document.addEventListener("scroll", light, { passive: true });
  window.addEventListener("hashchange", light);
  light();
  list.addEventListener("click", ({ target }) => {
    if (target instanceof HTMLAnchorElement && list.matches(":popover-open")) {
      list.hidePopover();
    }
  });
}

/* Of a path wider than a phone, the end is what one needs. */
const way = document.querySelector("[data-path]");
way?.scrollTo({ left: way.scrollWidth });
