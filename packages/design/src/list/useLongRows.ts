import type { LongLists } from "../usual";
import type { Kept } from "./kept";
import type { DrawnRow, Spaces } from "./rows";
import type { Shape } from "./shape";
import { defaultRangeExtractor, useVirtualizer } from "@tanstack/react-virtual";
import { useState } from "react";
import { keptOf } from "./kept";
import { rowsIn, spacesOf, stacked, withRows } from "./rows";
import { observeOffset, observeRect } from "./scroller";
import { useMeasuredRows } from "./useMeasuredRows";

export interface LongRowsProps extends LongLists {
  /** How many things there are. */
  readonly count: number;
  /** What the list is known by, on the way back to it. */
  readonly name: string;
  /** The places of things that are drawn out of sight too. */
  readonly staying: readonly number[];
}

/** What is known of a list so far. */
export interface Known {
  readonly kept: Kept;
  readonly shape: Shape | null;
  readonly scroller: HTMLElement | null;
}

/** A list that the browser was not asked about yet. */
const unknown: Shape = { columns: 1, gap: 0, row: 0, offset: 0 };

export interface LongRows {
  /** The rows to draw, from the first one on. */
  readonly rows: readonly DrawnRow[];
  readonly spaces: Spaces;
  readonly columns: number;
  /** Goes to the list. */
  readonly ref: (list: HTMLElement | null) => void;
}

/** Which things of a long list are drawn, and the room for the others. */
export function useLongRows(props: LongRowsProps): LongRows {
  const { count, name, whole } = props;
  const [kept] = useState(() => keptOf(name));
  const [shape, setShape] = useState(kept.shape);
  const [scroller, setScroller] = useState<HTMLElement | null>(null);
  const known = { kept, shape, scroller };
  const virtualizer = useRowsInSight(props, known);
  const { columns, gap, offset } = shape ?? unknown;

  const inSight = virtualizer.getVirtualItems();
  const { rows, total } =
    inSight.length > 0
      ? {
          rows: inSight.map(({ index, start, end }) => ({
            ...{ index, start: start - offset, end: end - offset },
          })),
          total: virtualizer.getTotalSize(),
        }
      : firstRows({ count, whole }, known);

  const ref = useMeasuredRows({
    ...{ ...known, name, rows, virtualizer },
    isLong: count > whole,
    onSeen: (seen, shape) => {
      setScroller(seen.scroller);
      setShape(shape);
    },
  });
  return { rows, spaces: spacesOf(rows, { total, gap }), columns, ref };
}

const sizeIn =
  ({ kept, shape }: Known) =>
  (row: number): number =>
    kept.sizes.get(row) ?? (shape ?? unknown).row;

/** What is drawn while nothing is known of the window on the list. */
function firstRows(
  { count, whole }: Pick<LongRowsProps, "count" | "whole">,
  known: Known,
) {
  const { columns, gap } = known.shape ?? unknown;
  const sizes = Array.from(
    { length: rowsIn(count, columns) },
    (_, row) => row,
  ).map(sizeIn(known));
  const { rows, total } = stacked(sizes, gap);
  return { rows: rows.slice(0, rowsIn(whole, columns)), total };
}

/** The keyboard goes from a row to the one beside it. */
const withNeighbors = (row: number) => [row - 1, row, row + 1];

function useRowsInSight(
  { count, staying, whole, beside }: LongRowsProps,
  known: Known,
) {
  const { shape, scroller } = known;
  const { columns, gap, offset, row } = shape ?? unknown;
  const rows = rowsIn(count, columns);
  // eslint-disable-next-line react-hooks/incompatible-library
  return useVirtualizer<HTMLElement, HTMLElement>({
    count: rows,
    enabled: count > whole && scroller !== null,
    estimateSize: sizeIn(known),
    gap,
    getScrollElement: () => scroller,
    initialOffset: () => scroller?.scrollTop ?? 0,
    observeElementOffset: observeOffset,
    observeElementRect: observeRect,
    overscan: scroller
      ? Math.ceil((beside * scroller.clientHeight) / Math.max(1, row + gap))
      : 0,
    rangeExtractor: (range) =>
      withRows(
        defaultRangeExtractor(range),
        staying.flatMap((at) => withNeighbors(Math.floor(at / columns))),
        rows,
      ),
    scrollMargin: offset,
    // Rows are measured before the browser paints, so nothing has to hurry.
    useFlushSync: false,
  });
}
