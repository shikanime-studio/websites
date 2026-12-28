/* The part of the page on show is lit, and choosing one closes the list. */
const list = document.querySelector<HTMLElement>("#parts");
const links = Array.from(list?.querySelectorAll("a") ?? []);

function light() {
  const passed = links.filter((link) => {
    const id = decodeURIComponent(link.hash.slice(1));
    const heading = document.getElementById(id);
    return heading !== null && heading.getBoundingClientRect().top < 160;
  });
  const current = passed.at(-1);
  for (const link of links) {
    if (link === current) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
}

if (list) {
  document.addEventListener("scroll", light, { passive: true });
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
