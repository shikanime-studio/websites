/**
 * Moving what scrolls. An open window pins the page behind it, which then only
 * moves by where its body is. Closing the window puts it back.
 */

/** Whether the page is pinned behind a window. */
export const isPinned = (): boolean => document.body.style.position === "fixed";

const isPinnedPage = (scroller: Element): boolean =>
  scroller === document.scrollingElement && isPinned();

/** How far something is scrolled. */
export const positionOf = (scroller: Element): number =>
  isPinnedPage(scroller)
    ? -(Number.parseFloat(document.body.style.top) || 0)
    : scroller.scrollTop;

/**
 * Scrolls something to a position. A pinned page can go past its end, so that
 * its last lines come out from behind the window.
 */
export function moveTo(scroller: Element, position: number): void {
  if (!isPinnedPage(scroller)) {
    scroller.scrollTop = position;
    return;
  }
  document.body.style.top = `${String(-Math.max(0, position))}px`;
}
