import { tracksOf } from "./rows";
import { offsetIn, scrollerOf } from "./scroller";

/** How a list is set out, as the browser says it. */
export interface Shape {
  readonly columns: number;
  /** Between rows, in pixels. */
  readonly gap: number;
  /** How high a row is that was not drawn yet. */
  readonly row: number;
  /** How far below the top of what scrolls it the list begins. */
  readonly offset: number;
}

/** A list as it stands on the page. */
export interface Seen {
  readonly scroller: HTMLElement;
  readonly shape: Shape;
  /** How high each thing in a column of it is, spaces included. */
  readonly sizes: readonly number[];
}

const heightOf = (element: Element) => element.getBoundingClientRect().height;

/** The one in the middle, which a row or a space unlike the rest can't move. */
const middleOf = (sizes: readonly number[]) =>
  [...sizes].sort((a, b) => a - b)[Math.floor(sizes.length / 2)] ?? 0;

/** Reads how a list stands, or null while it takes up no room. */
export function seenOf(list: HTMLElement): Seen | null {
  if (list.clientWidth === 0) return null;
  const { display, gridTemplateColumns, gridTemplateRows, rowGap } =
    getComputedStyle(list);
  const isGrid = display === "grid";
  const sizes = isGrid
    ? tracksOf(gridTemplateRows)
    : Array.from(list.children, heightOf);
  const scroller = scrollerOf(list);
  return {
    scroller,
    sizes,
    shape: {
      columns: isGrid ? tracksOf(gridTemplateColumns).length || 1 : 1,
      gap: Number.parseFloat(rowGap) || 0,
      row: middleOf(sizes),
      offset: offsetIn(scroller, list),
    },
  };
}

/** The same shape where little changed, so that nothing is drawn again. */
export function shapeAfter(before: Shape | null, now: Shape): Shape {
  if (before?.columns !== now.columns || before.gap !== now.gap) return now;
  return Math.abs(before.offset - now.offset) < 1
    ? before
    : { ...before, offset: now.offset };
}
