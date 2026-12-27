import type { FileItem } from "../../lib/photos/fs";
import { useAtomSet } from "@effect/atom-react";
import { useEffect, useId } from "react";
import { nearbyAtom } from "../../lib/photos/nearby-atoms";

interface Shown {
  readonly files: readonly FileItem[];
  /** The rows or columns on screen, once they are known. */
  readonly range: {
    readonly startIndex: number;
    readonly endIndex: number;
  } | null;
  /** Photos in each of them. */
  readonly each?: number;
  /** How many of them to load on both sides. */
  readonly beside: number;
}

/** Has the photos that a list shows loaded first, and then those beside them. */
export function useNearby({ files, range, each = 1, beside }: Shown) {
  const list = useId();
  const setNearby = useAtomSet(nearbyAtom);
  const start = range?.startIndex;
  const end = range?.endIndex;

  useEffect(() => {
    if (start === undefined || end === undefined) return;
    const nearby = {
      ...{ files, first: start * each, last: (end + 1) * each - 1 },
      beside: beside * each,
    };
    setNearby({ list, nearby });
  }, [files, start, end, each, beside, list, setNearby]);

  useEffect(() => () => setNearby({ list, nearby: null }), [list, setNearby]);
}
