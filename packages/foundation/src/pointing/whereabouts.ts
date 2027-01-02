import { seekInLists } from "@shikanime-studio/design/list/sought";
import { isPinned, moveTo, positionOf } from "./scrolling";

/** A box on the window, in pixels. */
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Something on the page, by an attribute that marks it and what that says. */
export interface Mark {
  readonly by: string;
  readonly id: string;
  /** The only address that has it, when another page has one of its name. */
  readonly on?: string;
}

/**
 * Where something is: itself first, then what it is in, and what leads there.
 * The first of them that is on screen is what is pointed at.
 */
export type Whereabouts = readonly Mark[];

/** What leads to a page: a tab, a row of a list, a line of a menu. */
export const page = (href: string): Mark => ({ by: "href", id: href });
/** The same while the page can't be opened: it is grey, without an address. */
export const greyedPage = (href: string): Mark => ({
  by: "data-greyed-page",
  id: href,
});
/** The key of the header for the settings, and all that opens under it. */
export const SettingsKey: Mark = { by: "popovertarget", id: "studio-settings" };
/** The name of the app, with the pages and the apps behind it. */
export const AppsKey: Mark = { by: "popovertarget", id: "studio-apps" };

const isSeen = (element: Element): boolean => {
  const { width, height } = element.getBoundingClientRect();
  return width > 0 && height > 0;
};

/** The first of these that is there and takes up room. */
export function findFirst(where: Whereabouts): Element | null {
  for (const { by, id, on = location.pathname } of where) {
    if (on !== location.pathname) continue;
    const all = document.querySelectorAll(`[${by}="${CSS.escape(id)}"]`);
    // A long list has it ready by the next look.
    if (all.length === 0) seekInLists(by, id);
    const seen = Array.from(all).find(isSeen);
    if (seen) return seen;
  }
  return null;
}

/** What two boxes share, or null if that is nothing. */
export function shared(a: Box, b: Box): Box | null {
  const left = Math.max(a.left, b.left);
  const top = Math.max(a.top, b.top);
  const width = Math.min(a.left + a.width, b.left + b.width) - left;
  const height = Math.min(a.top + a.height, b.top + b.height) - top;
  return width > 0 && height > 0 ? { left, top, width, height } : null;
}

const boxOf = (element: Element): Box => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height };
};

const cuts = (element: Element): boolean =>
  getComputedStyle(element).overflow !== "visible";

/** Room between an element and the line around it. */
const Gap = 4;

const around = ({ left, top, width, height }: Box): Box => ({
  ...{ left: left - Gap, top: top - Gap },
  ...{ width: width + 2 * Gap, height: height + 2 * Gap },
});

/** The box around the part of an element that is in sight, on the window. */
export function boxInSight(element: Element): Box | null {
  let box: Box | null = boxOf(element);
  for (let outer = element.parentElement; box && outer;) {
    if (cuts(outer)) box = shared(box, boxOf(outer));
    outer = outer.parentElement;
  }
  return (
    box &&
    shared(around(box), {
      ...{ left: 0, top: 0 },
      ...{ width: window.innerWidth, height: window.innerHeight },
    })
  );
}

const Still = new Set(["fixed", "sticky"]);

/**
 * What scrolls an element up and down: a panel around it, or the page. Nothing
 * does for what stays on screen, as the header.
 */
export function scrollerOf(element: Element): Element | null {
  for (let outer: Element | null = element; outer;) {
    const { overflowY, position } = getComputedStyle(outer);
    const isAround = outer !== element && outer !== document.documentElement;
    if (isAround && (overflowY === "auto" || overflowY === "scroll"))
      return outer;
    // An open window pins the body, and the page can still be moved.
    if (outer !== document.body && Still.has(position)) return null;
    outer = outer.parentElement;
  }
  return document.scrollingElement;
}

/** The most that a header takes of the top of the page. */
const HeaderRoom = 112;

/** Whether the window of the search is over a part of this. */
function isBehindSearch(box: Box): boolean {
  const search = document.querySelector("dialog:has([data-search])");
  return search !== null && shared(box, boxOf(search)) !== null;
}

/**
 * Scrolls to an element, unless all of it is in sight. While the search is open
 * that is above its window, where there is room for it.
 */
export function bringUp(element: Element, scroller: Element): void {
  if (scroller !== document.scrollingElement) {
    element.scrollIntoView({ block: "nearest" });
    return;
  }
  const box = boxOf(element);
  const { top, height } = box;
  const isInSight = top >= HeaderRoom && top + height <= window.innerHeight;
  if (isInSight && !isBehindSearch(box)) return;
  const to = isPinned() ? HeaderRoom : (window.innerHeight - height) / 2;
  moveTo(scroller, positionOf(scroller) + top - to);
}
