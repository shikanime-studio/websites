import type { RefCallback } from "react";
import { useCallback, useState } from "react";

/**
 * Whether what gets the ref is this many pixels wide. It is known before the
 * first drawing, so that nothing jumps once it is there.
 */
export function useHasRoom(
  least: number,
): readonly [RefCallback<HTMLElement>, boolean] {
  const [hasRoom, setHasRoom] = useState(false);
  const ref = useCallback(
    (element: HTMLElement | null) => {
      if (!element) return;
      const look = () => setHasRoom(element.clientWidth >= least);
      look();
      const observer = new ResizeObserver(look);
      observer.observe(element);
      return () => observer.disconnect();
    },
    [least],
  );
  return [ref, hasRoom];
}
