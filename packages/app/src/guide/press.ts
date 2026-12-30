import type { MouseEvent } from "react";

/** With any other press, a link opens as the browser would have it. */
export const isPlain = (event: MouseEvent) =>
  event.button === 0 &&
  !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
