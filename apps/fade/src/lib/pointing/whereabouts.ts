import type { Box } from "../workspace/grid-boxes";

/** Something on the page, by an attribute that marks it and what that says. */
export interface Mark {
  readonly by: string;
  readonly id: string;
}

/**
 * Where something is: itself first, then what it is in, and what leads there.
 * The first of them that is on screen is what is pointed at.
 */
export type Whereabouts = readonly Mark[];

/** One slider of a tool. */
export const SliderAttribute = "data-slider";
export const sliderId = (tool: string, param: string): string =>
  `${tool}.${param}`;
/** One version of the edits. */
export const VersionAttribute = "data-version";
/** A folded panel, which is only its name. */
export const FoldedAttribute = "data-folded-panel";
/** One of the editor's own keys in the header. */
export const KeyAttribute = "data-key";
export type Key = "ask" | "layouts" | "versions";

const isSeen = (element: Element): boolean => {
  const { width, height } = element.getBoundingClientRect();
  return width > 0 && height > 0;
};

/** The first of these that is there and takes up room. */
export function findFirst(where: Whereabouts): Element | null {
  for (const { by, id } of where) {
    const all = document.querySelectorAll(`[${by}="${CSS.escape(id)}"]`);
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

/** What scrolls an element up and down, if anything does. */
export function scrollerOf(element: Element): Element | null {
  for (let outer = element.parentElement; outer;) {
    const { overflowY } = getComputedStyle(outer);
    if (overflowY === "auto" || overflowY === "scroll") return outer;
    outer = outer.parentElement;
  }
  return null;
}
