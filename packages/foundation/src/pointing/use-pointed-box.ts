import type { Box } from "./whereabouts";
import { useAtom } from "@effect/atom-react";
import { Duration } from "effect";
import { useEffect, useRef, useState } from "react";
import { usualPointing } from "../usual";
import { pointedAtom } from "./pointing-atoms";
import { isPinned, moveTo, positionOf } from "./scrolling";
import { boxInSight, bringUp, findFirst, scrollerOf } from "./whereabouts";

const lasts = Duration.toMillis(usualPointing);

const isSame = (a: Box | null, b: Box | null): boolean =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.left === b.left &&
    a.top === b.top &&
    a.width === b.width &&
    a.height === b.height);

interface Pointer {
  readonly where: Parameters<typeof findFirst>[0];
  readonly show: (box: Box | null) => void;
  /** Scrolls to something else than before. */
  readonly start: (element: Element | null) => void;
}

/** Points at it wherever it goes. `onRest` is told how long it was the same. */
function follow({ where, show, start }: Pointer, onRest: (ms: number) => void) {
  let last: Element | null = null;
  let wasPinned = isPinned();
  let since = performance.now();
  let frame = 0;
  const look = () => {
    const element = findFirst(where);
    // The page goes back to where it was as the search closes.
    if (element !== last || isPinned() !== wasPinned) {
      last = element;
      wasPinned = isPinned();
      since = performance.now();
      start(element);
    }
    show(element && boxInSight(element));
    frame = requestAnimationFrame(look);
    onRest(performance.now() - since);
  };
  frame = requestAnimationFrame(look);
  return () => cancelAnimationFrame(frame);
}

/** Whoever goes on has seen it. The key that chose it is over by now. */
function onceTheyGoOn(end: () => void) {
  window.addEventListener("keydown", end, true);
  window.addEventListener("pointerdown", end, true);
  return () => {
    window.removeEventListener("keydown", end, true);
    window.removeEventListener("pointerdown", end, true);
  };
}

/** What was scrolled, and how far down each was before. */
type Scrolled = Map<Element, number>;

function scrollTo(element: Element, scrolled: Scrolled) {
  const scroller = scrollerOf(element);
  if (!scroller) return;
  if (!scrolled.has(scroller)) scrolled.set(scroller, positionOf(scroller));
  bringUp(element, scroller);
}

function scrollBack(scrolled: Scrolled) {
  for (const [scroller, top] of scrolled) moveTo(scroller, top);
  scrolled.clear();
}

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
  const scrolledRef = useRef<Scrolled>(new Map());

  useEffect(() => {
    const scrolled = scrolledRef.current;
    const show = (next: Box | null) =>
      setBox((now) => (isSame(now, next) ? now : next));
    if (!pointed) {
      scrollBack(scrolled);
      show(null);
      return;
    }
    const start = (element: Element | null) => {
      setTurn((now) => now + 1);
      if (element) scrollTo(element, scrolled);
    };
    const pointer = { where: pointed.where, show, start };
    if (pointed.state !== "chosen") return follow(pointer, () => undefined);
    const end = () => point({ _tag: "end" });
    const stopFollowing = follow(pointer, (rested) => {
      if (rested > lasts) end();
    });
    const stopWaiting = onceTheyGoOn(end);
    return () => {
      // It is where it was brought, and stays there.
      scrolled.clear();
      stopFollowing();
      stopWaiting();
    };
  }, [pointed, point]);

  // Another page has none of it.
  useEffect(() => () => point({ _tag: "end" }), [point]);

  return { box, turn, state: pointed?.state };
}
