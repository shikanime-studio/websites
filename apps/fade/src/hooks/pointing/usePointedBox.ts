import type { Box } from "../../lib/workspace/grid-boxes";
import { useAtom } from "@effect/atom-react";
import { useEffect, useRef, useState } from "react";
import { pointedAtom } from "../../lib/pointing/pointing-atoms";
import {
  boxInSight,
  findFirst,
  scrollerOf,
} from "../../lib/pointing/whereabouts";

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
 * scrolls to each, and back once nothing was chosen. What was chosen may come
 * in steps, first its tab and then itself, and is followed as it does.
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
    const bringUp = (element: Element | null) => {
      setTurn((now) => now + 1);
      const scroller = element && scrollerOf(element);
      if (!scroller) return;
      if (!scrolled.has(scroller)) scrolled.set(scroller, scroller.scrollTop);
      element.scrollIntoView({ block: "nearest" });
    };

    if (!pointed) {
      for (const [scroller, top] of scrolled) scroller.scrollTop = top;
      scrolled.clear();
      show(null);
      return;
    }
    if (pointed.state === "marked") {
      const element = findFirst(pointed.where);
      const measure = () => show(element && boxInSight(element));
      bringUp(element);
      measure();
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }

    let last: Element | null = null;
    let since = performance.now();
    let frame = 0;
    const follow = () => {
      const element = findFirst(pointed.where);
      if (element !== last) {
        last = element;
        since = performance.now();
        bringUp(element);
      }
      show(element && boxInSight(element));
      if (performance.now() - since > PointingTime) {
        point({ _tag: "end" });
        return;
      }
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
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
