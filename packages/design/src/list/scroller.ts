import type { Virtualizer } from "@tanstack/react-virtual";

/** What moves the list: a panel around it, or the page. */
export function scrollerOf(list: HTMLElement): HTMLElement {
  for (let outer = list.parentElement; outer; outer = outer.parentElement) {
    if (outer === document.body) break;
    const { overflowY } = getComputedStyle(outer);
    const canScroll = overflowY === "auto" || overflowY === "scroll";
    if (canScroll && outer.scrollHeight > outer.clientHeight) return outer;
  }
  return document.documentElement;
}

const isPage = (scroller: HTMLElement) => scroller === document.documentElement;

/** Where the inside of it begins on the window. */
const edgeOf = (scroller: HTMLElement) =>
  isPage(scroller)
    ? 0
    : scroller.getBoundingClientRect().top + scroller.clientTop;

/** How far below the top of what scrolls the list begins. */
export const offsetIn = (scroller: HTMLElement, list: HTMLElement): number =>
  list.getBoundingClientRect().top +
  list.clientTop -
  edgeOf(scroller) +
  scroller.scrollTop;

type Rows = Virtualizer<HTMLElement, HTMLElement>;

/** Tells how large the window on the list is, now and when it changes. */
export function observeRect(
  { scrollElement }: Rows,
  tell: (rect: { width: number; height: number }) => void,
) {
  if (!scrollElement) return;
  // For the page that is the window, and not all of its height.
  const look = () =>
    tell({
      width: scrollElement.clientWidth,
      height: scrollElement.clientHeight,
    });
  look();
  if (isPage(scrollElement)) {
    window.addEventListener("resize", look);
    return () => window.removeEventListener("resize", look);
  }
  const observer = new ResizeObserver(look);
  observer.observe(scrollElement);
  return () => observer.disconnect();
}

/** Tells how far the list has moved, and when it comes to rest. */
export function observeOffset(
  { scrollElement, options }: Rows,
  tell: (offset: number, isScrolling: boolean) => void,
) {
  if (!scrollElement) return;
  // The page tells of its moves on the document.
  const told = isPage(scrollElement) ? document : scrollElement;
  let rest: ReturnType<typeof setTimeout> | undefined;
  const moved = () => {
    tell(scrollElement.scrollTop, true);
    clearTimeout(rest);
    rest = setTimeout(
      () => tell(scrollElement.scrollTop, false),
      options.isScrollingResetDelay,
    );
  };
  told.addEventListener("scroll", moved, { passive: true });
  return () => {
    clearTimeout(rest);
    told.removeEventListener("scroll", moved);
  };
}
