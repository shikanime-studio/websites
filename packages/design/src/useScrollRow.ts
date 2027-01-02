import type { WheelEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { moreBeside } from "./scroll-more";

/** Has the wheel of a mouse, which only goes up and down, move a row. */
function scrollAcross({
  currentTarget: row,
  deltaX,
  deltaY,
  shiftKey,
}: WheelEvent<HTMLElement>) {
  if (!shiftKey && Math.abs(deltaY) > Math.abs(deltaX)) {
    row.scrollLeft += deltaY;
  }
}

/** The one that is open, whether it is a tab or a button. */
const Open = "[aria-selected=true], [aria-expanded=true]";

/**
 * A row of tabs or buttons that moves on where it is too narrow for them, with a
 * wheel, a trackpad and a finger. It fades on the side that has more. With the
 * name of the one in front, it goes to that by itself.
 */
export function useScrollRow<T extends HTMLElement = HTMLDivElement>(
  front?: string,
) {
  const ref = useRef<T>(null);
  const [more, setMore] = useState("");
  const isOver = more !== "";
  const look = () => {
    if (ref.current) setMore(moreBeside(ref.current));
  };

  // Its tabs can change while its own size does not, so it looks each time.
  useEffect(() => {
    const row = ref.current;
    if (!row) return;
    const observer = new ResizeObserver(() => setMore(moreBeside(row)));
    observer.observe(row);
    for (const tab of Array.from(row.children)) observer.observe(tab);
    return () => observer.disconnect();
  });
  useEffect(() => {
    if (front === undefined) return;
    ref.current
      ?.querySelector(Open)
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [front, isOver]);

  return {
    isOver,
    row: {
      ref,
      onScroll: look,
      onWheel: scrollAcross,
      "data-studio-more": more || undefined,
    },
  };
}
