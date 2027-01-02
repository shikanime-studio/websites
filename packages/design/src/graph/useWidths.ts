import type { RefObject } from "react";
import type { Widths } from "./graph-layout";
import { useEffectEvent, useLayoutEffect, useState } from "react";

const none: Widths = new Map();

/** Takes the width of a place by its id, or that the place is gone. */
export type OnWidth = (id: string, width: number | undefined) => void;

/** The same widths as before, unless this one changes them. */
export function withWidth(
  widths: Widths,
  id: string,
  width: number | undefined,
): Widths {
  if (widths.get(id) === width) return widths;
  const others = [...widths].filter(([other]) => other !== id);
  return new Map(width === undefined ? others : [...others, [id, width]]);
}

/** How wide each place of a graph is with what it says. */
export function useWidths() {
  const [widths, setWidths] = useState(none);
  const onWidth: OnWidth = (id, width) =>
    setWidths((before) => withWidth(before, id, width));
  return { widths, onWidth };
}

/** Tells how wide an element is before it is first seen, and once it changes. */
export function useOwnWidth(
  ref: RefObject<HTMLElement | null>,
  id: string,
  onWidth: OnWidth,
) {
  const tell = useEffectEvent(onWidth);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const look = () => tell(id, element.getBoundingClientRect().width);
    look();
    const observer = new ResizeObserver(look);
    observer.observe(element);
    return () => {
      observer.disconnect();
      tell(id, undefined);
    };
  }, [ref, id]);
}
