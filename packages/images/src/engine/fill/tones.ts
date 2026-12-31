import type { LevelFill } from "./level-fill";
import { Channels, inside, Pixel, Square } from "./level";

/** How often each square is matched to those beside it. */
const Rounds = 200;
/** An edge that is this much off is that of something else, not of the light. */
const ToneSlack = 24;

type Tone = [number, number, number];
type Cell = LevelFill["cells"][number];
type SourceOf = (cell: number) => number;

/** How much lighter one place is than another, in each color. */
const addDifference = (
  sum: Tone,
  colors: LevelFill["level"]["colors"],
  one: number,
  other: number,
  share = 1,
): void => {
  for (const channel of Channels) {
    sum[channel]! +=
      share * (colors[one * 3 + channel]! - colors[other * 3 + channel]!);
  }
};

/** What a square is off from the photo at the edge, and how sure that is. */
function edgeOf({ level }: LevelFill, { x, y }: Cell, by: number) {
  const { width, marks, colors } = level;
  const edge: Tone = [0, 0, 0];
  let shown = 0;
  for (const { across, down, share } of Square) {
    if (!inside(level, x + across, y + down)) continue;
    const at = (y + down) * width + x + across;
    if (marks[at] === Pixel.hole) continue;
    const difference: Tone = [0, 0, 0];
    addDifference(difference, colors, at, at + by);
    const off = Math.hypot(...difference);
    const trust = share / (1 + (off / ToneSlack) ** 4);
    shown += trust;
    addDifference(edge, colors, at, at + by, trust);
  }
  return { edge, shown };
}

const Sides = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** What a square is off from one beside it, where they lie over each other. */
function besideOf(
  { level }: LevelFill,
  { x, y }: Cell,
  [i, j]: (typeof Sides)[number],
  by: number,
  than: number,
): readonly number[] | null {
  const sums: Tone = [0, 0, 0];
  let count = 0;
  for (const { across, down } of Square) {
    if ((i !== 0 && i * across <= 0) || (j !== 0 && j * down <= 0)) continue;
    if (!inside(level, x + across, y + down)) continue;
    const at = (y + down) * level.width + x + across;
    count += 1;
    addDifference(sums, level.colors, at + than, at + by);
  }
  return count > 0 ? sums.map((sum) => sum / count) : null;
}

/** What a square has to meet: the edge, and those beside it. */
function linksOf(fill: LevelFill, cell: number, sourceOf: SourceOf) {
  const own = fill.cells[cell]!;
  const by = sourceOf(cell);
  const beside = Sides.flatMap((side) => {
    const other = fill.cellAt(own.column + side[0], own.row + side[1]);
    if (other < 0) return [];
    const off = besideOf(fill, own, side, by, sourceOf(other));
    return off ? [{ other, by: off }] : [];
  });
  return { ...edgeOf(fill, own, by), beside };
}

/** Brings one square closer to what is around it. */
function settle(
  changes: Float64Array,
  { edge, shown, beside }: ReturnType<typeof linksOf>,
  cell: number,
): void {
  const total = shown + beside.length;
  if (total === 0) return;
  for (const channel of Channels) {
    const sum = beside.reduce(
      (sum, { other, by }) =>
        sum + changes[other * 3 + channel]! + by[channel]!,
      edge[channel]!,
    );
    changes[cell * 3 + channel] = sum / total;
  }
}

/**
 * What to add to each square so that it meets those beside it, and the photo at
 * the edge: light that falls off goes on across the hole.
 */
export function matchTones(fill: LevelFill): Float64Array {
  const { cells, offsets, level } = fill;
  const sourceOf = (cell: number) =>
    offsets[cell * 2 + 1]! * level.width + offsets[cell * 2]!;
  const changes = new Float64Array(cells.length * 3);
  const links = cells.map((_, cell) => linksOf(fill, cell, sourceOf));
  for (let round = 0; round < Rounds; round++) {
    links.forEach((link, cell) => {
      settle(changes, link, cell);
    });
  }
  return changes;
}
