import type { Cell } from "./duel";
import { board, middle } from "./duel";

/** How high above their feet the middle of a person is. */
const waist = 80;

/** Where the middle of a person in a cell is, on what covers the board. */
export function spotOn(
  over: Element,
  cell: Cell,
): { left: number; top: number } {
  const { width, height } = over.getBoundingClientRect();
  const scale = Math.max(width / board.width, height / board.height);
  const { left, top } = middle(cell);
  return {
    left: width / 2 + (left - board.width / 2) * scale,
    top: height / 2 + (top - waist - board.height / 2) * scale,
  };
}
