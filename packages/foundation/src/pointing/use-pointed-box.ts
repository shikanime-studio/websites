import type { Box } from "./whereabouts";
import { useAtom } from "@effect/atom-react";
import { useEffect, useRef, useState } from "react";
import { pointedAtom } from "./pointing-atoms";
import { isPinned, moveTo, positionOf } from "./scrolling";
import { boxInSight, bringUp, findFirst, scrollerOf } from "./whereabouts";

/** How long what was chosen stays pointed at, in milliseconds. */
export const PointingTime = 2400;

const isSame = (a: Box | null, b: Box | null): boolean =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.left === b.left &&
    a.top === b.top &&
    a.width === b.width &&
    a.height === b.height);

/**
 * Where to draw what is pointed at. While results are only looked at, a panel
 * scrolls to each, and back once nothing was chosen. Either may come late or in
 * steps, first its tab and then itself, and is followed as it does.
 */
export function usePointedBox() {
  const [pointed, point] = useAtom(pointedAtom);
  const [box, setBox] = useState<Box | null>(null);
  /** Counts what was pointed at, so that each starts anew. */
  const [turn, setTurn] = useState(0);
  const scrolledRef = useRef(new Map<Element, number>());

  useEffect(() => {
    const scrolled = scrolledRef.current;
    const show = (next: Box | null) =>
      setBox((now) => (isSame(now, next) ? now : next));
    const start = (element: Element | null) => {
      setTurn((now) => now + 1);
      const scroller = element && scrollerOf(element);
      if (!scroller) return;
      if (!scrolled.has(scroller)) scrolled.set(scroller, positionOf(scroller));
      bringUp(element, scroller);
    };

    if (!pointed) {
      for (const [scroller, top] of scrolled) moveTo(scroller, top);
      scrolled.clear();
      show(null);
      return;
    }
    const isChosen = pointed.state === "chosen";
    let last: Element | null = null;
    let wasPinned = isPinned();
    let since = performance.now();
    let frame = 0;
    const follow = () => {
      const element = findFirst(pointed.where);
      // The page goes back to where it was as the search closes.
      if (element !== last || isPinned() !== wasPinned) {
        last = element;
        wasPinned = isPinned();
        since = performance.now();
        start(element);
      }
      show(element && boxInSight(element));
      if (isChosen && performance.now() - since > PointingTime) {
        point({ _tag: "end" });
        return;
      }
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    if (!isChosen) return () => cancelAnimationFrame(frame);
    // Whoever goes on has seen it. The key that chose it is over by now.
    const end = () => point({ _tag: "end" });
    window.addEventListener("keydown", end, true);
    window.addEventListener("pointerdown", end, true);
    return () => {
      // It is where it was brought, and stays there.
      scrolled.clear();
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", end, true);
      window.removeEventListener("pointerdown", end, true);
    };
  }, [pointed, point]);

  // Another page has none of it.
  useEffect(() => () => point({ _tag: "end" }), [point]);

  return { box, turn, state: pointed?.state };
}
