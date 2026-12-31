import type { RefObject } from "react";
import { useLayoutEffect, useRef } from "react";

/**
 * What outlives the popover, as another one takes its place once it is known
 * who is signed in.
 */
export interface NewsPlace {
  readonly listRef: RefObject<HTMLDivElement | null>;
  readonly isOpenRef: RefObject<boolean>;
}

export function useNewsPlace(): NewsPlace {
  return {
    listRef: useRef<HTMLDivElement>(null),
    isOpenRef: useRef(false),
  };
}

/** A list that was opened stays open when another takes its place. */
export function useStayOpen({ listRef, isOpenRef }: NewsPlace) {
  useLayoutEffect(() => {
    if (isOpenRef.current) listRef.current?.showPopover();
  }, [listRef, isOpenRef]);
}
