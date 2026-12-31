import type { MouseEvent } from "react";

/** With any other press, a link opens as the browser would have it. */
const isPlain = (event: MouseEvent) =>
  event.button === 0 &&
  !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);

/** The link in a text that such a press is on, or null. */
export const pressedLink = (event: MouseEvent) =>
  event.target instanceof Element && isPlain(event)
    ? event.target.closest("a")
    : null;
