import type { WheelEvent } from "react";
import { useEffect, useRef, useState } from "react";

/** The class of a row that moves on without a bar, which has no room there. */
export const tabScrollClass =
  "overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none]";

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

/**
 * A row of tabs that moves on where it is too narrow for them, with a wheel, a
 * trackpad and a finger, and by itself to the one in front.
 */
export function useTabScroll(front?: string) {
  const ref = useRef<HTMLDivElement>(null);
  const [isOver, setIsOver] = useState(false);

  // Its tabs can change while its own size does not, so it looks each time.
  useEffect(() => {
    const row = ref.current;
    if (!row) return;
    const look = () => setIsOver(row.scrollWidth > row.clientWidth + 1);
    const observer = new ResizeObserver(look);
    observer.observe(row);
    for (const tab of row.children) observer.observe(tab);
    return () => observer.disconnect();
  });
  useEffect(() => {
    ref.current
      ?.querySelector("[aria-selected=true]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [front, isOver]);

  return { isOver, row: { ref, onWheel: scrollAcross } };
}
