import type { Cell } from "./duel";
import { middle } from "./duel";

/** Moves what is drawn around nothing to the middle of a cell. */
export function at(cell: Cell): { transform: string } {
  const { left, top } = middle(cell);
  return { transform: `translate(${String(left)}px, ${String(top)}px)` };
}
