/*
 * One turn of a duel, by the rules of the game's `hakurei-core`: a declared card
 * marks its cells and goes off when the caster's next turn starts. It breaks if
 * she loses a fifth of her health, and missing somebody by one cell is worth a
 * point to them. Diagonals count as one step.
 */

export interface Cell {
  readonly x: number;
  readonly y: number;
}

export type Answer = "broken" | "grazed" | "hit" | "left";

export interface Turn {
  readonly hero: Cell;
  readonly steps: number;
  readonly points: number;
  /** What Remilia has lost since she declared the card. */
  readonly dealt: number;
  readonly answer: Answer | undefined;
}

export const side = 7;
export const remilia: Cell = { x: 3, y: 0 };
export const answers = ["left", "grazed", "broken", "hit"] as const;

/** Dream Seal, as Reimu has it at the first level. */
export const seal = { cost: 3, range: 4, damage: 10 } as const;

const target: Cell = { x: 4, y: 4 };
const reach = 2;
/** A fifth of Remilia's hundred. */
const breaking = 20;

export const start: Turn = {
  hero: target,
  steps: 5,
  points: 7,
  dealt: 0,
  answer: undefined,
};

export const apart = (a: Cell, b: Cell): number =>
  Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export const same = (a: Cell, b: Cell): boolean => apart(a, b) === 0;

export const cells: readonly Cell[] = Array.from(
  { length: side * side },
  (_, index) => ({ x: index % side, y: Math.floor(index / side) }),
);

export const isMarked = (cell: Cell): boolean => apart(cell, target) <= reach;

const isOpen = ({ x, y }: Cell) =>
  x >= 0 && y >= 0 && x < side && y < side && !same({ x, y }, remilia);

/** How many steps it takes to each cell, around Remilia, by `x + y * side`. */
export function stepsFrom(from: Cell): ReadonlyMap<number, number> {
  const found = new Map([[from.x + from.y * side, 0]]);
  const waiting = [from];
  for (const at of waiting) {
    const steps = (found.get(at.x + at.y * side) ?? 0) + 1;
    for (const cell of cells) {
      const key = cell.x + cell.y * side;
      if (apart(cell, at) !== 1 || !isOpen(cell) || found.has(key)) continue;
      found.set(key, steps);
      waiting.push(cell);
    }
  }
  return found;
}

/** Reimu on another cell, or the same turn if she cannot get there. */
export function walk(turn: Turn, to: Cell): Turn {
  if (turn.answer || !isOpen(to)) return turn;
  const steps = stepsFrom(turn.hero).get(to.x + to.y * side);
  if (steps === undefined || steps > turn.steps) return turn;
  return { ...turn, hero: to, steps: turn.steps - steps };
}

export const canCast = ({ answer, points, hero }: Turn): boolean =>
  !answer && points >= seal.cost && apart(hero, remilia) <= seal.range;

export function cast(turn: Turn): Turn {
  if (!canCast(turn)) return turn;
  const dealt = turn.dealt + seal.damage;
  return {
    ...turn,
    dealt,
    points: turn.points - seal.cost,
    answer: dealt >= breaking ? "broken" : undefined,
  };
}

/** Remilia's turn comes, and with it the card. */
export function end(turn: Turn): Turn {
  if (turn.answer) return turn;
  if (isMarked(turn.hero)) return { ...turn, answer: "hit" };
  const isNear = cells.some(
    (cell) => isMarked(cell) && apart(cell, turn.hero) === 1,
  );
  return { ...turn, answer: isNear ? "grazed" : "left" };
}

/** How the board lies in the picture of the mansion, in its pixels. */
export const board = { width: 1920, height: 1080, tile: 144 } as const;

/** The middle of a cell in that picture. */
export const middle = ({ x, y }: Cell): { left: number; top: number } => ({
  left: board.width / 2 + ((x - y) * board.tile) / 2,
  top: 348 + ((x + y + 1) * board.tile) / 4,
});
