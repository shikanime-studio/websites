import type { Virtualizer } from "@tanstack/react-virtual";
import type { DrawnRow } from "./rows";
import type { Seen, Shape } from "./shape";
import type { Known } from "./useLongRows";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { keep, placeInHistory, withMoved } from "./kept";
import { seenOf, shapeAfter } from "./shape";

/** A row that differs by less is as high as before, in pixels. */
const Slight = 0.5;

interface MeasuredRowsProps extends Known {
  readonly isLong: boolean;
  readonly name: string;
  readonly rows: readonly DrawnRow[];
  readonly virtualizer: Virtualizer<HTMLElement, HTMLElement>;
  readonly onSeen: (seen: Seen, shape: Shape) => void;
}

/** Each drawn row with its height. What stands for others is left out. */
function measured(rows: readonly DrawnRow[], sizes: readonly number[]) {
  let at = 0;
  return rows.flatMap(({ index }, place) => {
    const isAfterSpace = place > 0 && rows[place - 1]?.index !== index - 1;
    at += isAfterSpace ? 1 : 0;
    const size = sizes[at];
    at += 1;
    return size === undefined ? [] : [{ index, size }];
  });
}

/** Asks the browser how high rows are, before it paints them. */
export function useMeasuredRows({
  isLong,
  kept,
  name,
  onSeen,
  rows,
  scroller,
  shape,
  virtualizer,
}: MeasuredRowsProps) {
  const listRef = useRef<HTMLElement>(null);
  /** The thing to go to once the columns are others. */
  const topRef = useRef<number | null>(null);

  const look = useEffectEvent(() => {
    const seen = isLong && listRef.current && seenOf(listRef.current);
    if (!seen) return;
    const after = shapeAfter(shape, seen.shape);
    onSeen(seen, after);
    if (after.columns !== shape?.columns) {
      const top = virtualizer.range?.startIndex ?? 0;
      topRef.current = shape && top > 0 ? top * shape.columns : null;
      kept.sizes.clear();
      virtualizer.measure();
      return;
    }
    // From the last one up: what a row moves must not count for the next one.
    for (const { index, size } of measured(rows, seen.sizes).reverse()) {
      const before = kept.sizes.get(index);
      if (before !== undefined && Math.abs(before - size) < Slight) continue;
      kept.sizes.set(index, size);
      virtualizer.resizeItem(index, size);
    }
  });
  useLayoutEffect(() => look());

  const columns = shape?.columns ?? 1;
  useLayoutEffect(() => {
    if (topRef.current === null) return;
    const row = Math.floor(topRef.current / columns);
    topRef.current = null;
    virtualizer.scrollToIndex(row, { align: "start" });
  }, [columns, virtualizer]);

  useEffect(() => {
    if (!isLong || !listRef.current) return;
    const observer = new ResizeObserver(() => look());
    observer.observe(listRef.current);
    return () => observer.disconnect();
  }, [isLong]);

  useWayBack({ isLong, kept, name, shape, scroller, virtualizer });

  return (list: HTMLElement | null) => {
    listRef.current = list;
  };
}

/**
 * Keeps how the list was. The router goes back to where people were as soon as
 * the page is there, and a list that is read again comes later than that.
 */
function useWayBack({
  isLong,
  kept,
  name,
  scroller,
  shape,
  virtualizer,
}: Omit<MeasuredRowsProps, "onSeen" | "rows">) {
  const [place] = useState(() =>
    typeof window === "undefined" ? null : placeInHistory(),
  );
  useLayoutEffect(() => {
    const by = place !== null && kept.moved.get(place);
    if (isLong && scroller?.scrollTop === 0 && by) scroller.scrollTo(0, by);
  }, [isLong, kept, place, scroller]);

  const leave = useEffectEvent(() => {
    const by = scroller && virtualizer.scrollOffset;
    const moved = by === null ? kept.moved : withMoved(kept.moved, place, by);
    keep(name, { shape, sizes: kept.sizes, moved });
  });
  useLayoutEffect(() => () => leave(), []);
}
