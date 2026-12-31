import type { RefObject } from "react";
import type { Grab } from "./grab";
import type { Point } from "./graph-layout";
import { useEffect, useEffectEvent, useRef } from "react";
import { askMenu } from "./grab";

/** A finger that comes this soon after the graph moved is to stop it. */
const GlideTime = 150;

/**
 * What React can't do for a finger on the graph: refuse that the browser
 * scrolls while a step is carried, and ask for a menu where a finger stayed.
 */
export function useFingers(
  viewRef: RefObject<HTMLDivElement | null>,
  grabRef: RefObject<Grab | null>,
  onMenu: () => void,
) {
  /** Where a finger stayed and lifted, until its menu is asked for. */
  const heldAtRef = useRef<Point | null>(null);
  const scrolledAtRef = useRef(Number.NEGATIVE_INFINITY);

  const refuse = useEffectEvent((event: TouchEvent) => {
    if (grabRef.current?.does === "carry") event.preventDefault();
  });
  // Nor is it a tap, which would close the menu again.
  const lift = useEffectEvent((event: TouchEvent) => {
    const at = heldAtRef.current;
    if (!at) return;
    heldAtRef.current = null;
    onMenu();
    event.preventDefault();
    askMenu(at);
  });
  useEffect(() => {
    const element = viewRef.current;
    const given = new AbortController();
    const { signal } = given;
    const isActive = { signal, passive: false };
    element?.addEventListener(
      "scroll",
      ({ timeStamp }) => {
        scrolledAtRef.current = timeStamp;
      },
      { signal, passive: true },
    );
    element?.addEventListener("touchmove", (event) => refuse(event), isActive);
    element?.addEventListener("touchend", (event) => lift(event), isActive);
    return () => given.abort();
  }, [viewRef]);

  return {
    heldAtRef,
    isGliding: (now: number) => now - scrolledAtRef.current < GlideTime,
  };
}
