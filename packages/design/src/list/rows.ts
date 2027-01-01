/** A row that is drawn, and where it stands in the list, in pixels. */
export interface DrawnRow {
  readonly index: number;
  readonly start: number;
  readonly end: number;
}

/** What stands for the rows that aren't drawn, in pixels. */
export interface Spaces {
  readonly before: number;
  readonly after: number;
  /** Between a row and the next one that is drawn, by the index of the first. */
  readonly between: ReadonlyMap<number, number>;
}

interface Extent {
  /** All rows together, and the gaps between them. */
  readonly total: number;
  readonly gap: number;
}

/** The room that keeps each drawn row at its place. */
export function spacesOf(
  drawn: readonly DrawnRow[],
  { total, gap }: Extent,
): Spaces {
  const first = drawn[0];
  const last = drawn.at(-1);
  if (!first || !last) return { before: 0, after: total, between: new Map() };
  const between = new Map<number, number>();
  for (const [at, { index, end }] of drawn.entries()) {
    const next = drawn[at + 1];
    // The space is a thing in the list too, with a gap on each side.
    if (next && next.index > index + 1) {
      between.set(index, next.start - end - 2 * gap);
    }
  }
  return { before: first.start, after: total - last.end, between };
}

/** Rows one below the other, where the browser was not asked yet. */
export function stacked(
  sizes: readonly number[],
  gap: number,
): { readonly rows: readonly DrawnRow[]; readonly total: number } {
  let end = -gap;
  const rows = sizes.map((size, index) => {
    const start = end + gap;
    end = start + size;
    return { index, start, end };
  });
  return { rows, total: Math.max(0, end) };
}

const pixels = /([\d.]+)px/g;

/** The sizes in a `grid-template-rows` or `-columns`, as the browser says it. */
export const tracksOf = (template: string): number[] =>
  Array.from(template.matchAll(pixels), ([, size]) => Number(size));

/** How many rows there are. */
export const rowsIn = (count: number, columns: number): number =>
  Math.ceil(count / Math.max(1, columns));

/** The rows to draw: those asked for, with others that must stay. */
export const withRows = (
  rows: readonly number[],
  stay: readonly number[],
  count: number,
): number[] =>
  Array.from(new Set([...rows, ...stay]))
    .filter((row) => row >= 0 && row < count)
    .sort((a, b) => a - b);
