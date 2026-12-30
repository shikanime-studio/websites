import type { MouseEvent } from "react";

/** Closes the list that a link was pressed in, where it lies over the page. */
export function closeList({ target, currentTarget }: MouseEvent<HTMLElement>) {
  if (target instanceof Element && target.closest("a")) {
    currentTarget.closest<HTMLElement>(":popover-open")?.hidePopover();
  }
}
