import type { Cell, Turn } from "../../lib/duel";
import { at } from "../../lib/at";
import { board, cells, isMarked, side, stepsFrom } from "../../lib/duel";

const [half, quarter] = [board.tile / 2, board.tile / 4];
const diamond = `0,${String(-quarter)} ${String(half)},0 0,${String(quarter)} ${String(-half)},0`;

/** The cells of the board, which walk Reimu there. */
export function Ground({
  turn,
  onWalk,
}: {
  /** Nothing before the page is ready. */
  turn: Turn | undefined;
  onWalk: (to: Cell) => void;
}) {
  const steps = turn && !turn.answer ? stepsFrom(turn.hero) : undefined;
  return cells.map((cell) => {
    const index = cell.x + cell.y * side;
    const away = steps?.get(index) ?? Infinity;
    const isNear = away > 0 && away <= (turn?.steps ?? 0);
    return (
      // The keyboard walks with the arrows, which the board listens to.
      <g
        data-cell={index}
        data-marked={isMarked(cell) || undefined}
        data-near={isNear || undefined}
        key={index}
        onClick={() => {
          onWalk(cell);
        }}
        style={at(cell)}
      >
        <polygon className="ground" points={diamond} />
        {isMarked(cell) && (
          <polygon className="hatch" fill="url(#hatch)" points={diamond} />
        )}
      </g>
    );
  });
}
