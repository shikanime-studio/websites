import type { RefObject } from "react";
import { useEffect } from "react";

/** Marks what holds a picture until that is there, or can't be. */
function follow(image: HTMLImageElement, signal: AbortSignal) {
  const holder = image.parentElement;
  if (!holder || image.complete) return;
  const settle = () => holder.removeAttribute("data-picture");
  holder.setAttribute("data-picture", "loading");
  image.addEventListener("load", settle, { signal });
  image.addEventListener("error", settle, { signal });
}

/**
 * Shows the ring for the pictures of a text that was made into HTML ahead of
 * time, where there are no components.
 */
export function useWrittenPictures(
  textRef: RefObject<HTMLElement | null>,
  html: string | null,
) {
  useEffect(() => {
    const listening = new AbortController();
    textRef.current
      ?.querySelectorAll("img")
      .forEach((image) => follow(image, listening.signal));
    return () => listening.abort();
  }, [textRef, html]);
}
