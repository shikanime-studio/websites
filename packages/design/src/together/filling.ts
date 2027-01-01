import { createContext, use, useLayoutEffect } from "react";

/** What a part of a page waits for, besides its own answer. */
export interface Filled {
  /** Until the function that it gives is called. */
  readonly wait: (lack: "answer" | "filling") => () => void;
}

/** The part around. Without one, everything shows as it comes. */
export const FilledContext = createContext<Filled | null>(null);

/** Has the part around wait, for as long as it is there. */
export function useFills(lack: "answer" | "filling"): void {
  const around = use(FilledContext);
  useLayoutEffect(() => around?.wait(lack), [around, lack]);
}

/** Whether something is where people look now. Nobody waits for the rest. */
function isInSight(element: Element): boolean {
  const { top, bottom, left, right } = element.getBoundingClientRect();
  return (
    bottom >= 0 &&
    right >= 0 &&
    top <= window.innerHeight &&
    left <= window.innerWidth
  );
}

const isHere = (holder: Element) => {
  const image =
    holder instanceof HTMLImageElement ? holder : holder.querySelector("img");
  return image?.complete ?? false;
};

/** Has the part around wait for a picture, if it is in sight. */
export function useFillsPicture(
  holderRef: { readonly current: Element | null },
  isLoading: boolean,
): void {
  const around = use(FilledContext);
  useLayoutEffect(() => {
    const holder = holderRef.current;
    if (!around || !isLoading || !holder) return;
    if (isHere(holder) || !isInSight(holder)) return;
    return around.wait("filling");
  }, [around, holderRef, isLoading]);
}
