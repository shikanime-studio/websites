import type { LevelFill } from "./level-fill";
import { Channels, inside, Pixel, Square } from "./level";

/** How often each square is matched to those beside it. */
const Rounds = 200;
/** An edge that is this much off is that of something else, not of the light. */
const ToneSlack = 24;

/**
 * What to add to each square so that it meets those beside it, and the photo at
 * the edge: light that falls off goes on across the hole.
 */
export function matchTones(fill: LevelFill): Float64Array {
  const { cells, offsets, level } = fill;
  const { width, marks, colors } = level;
  const sourceOf = (cell: number) =>
    offsets[cell * 2 + 1]! * width + offsets[cell * 2]!;
  const changes = new Float64Array(cells.length * 3);
  const links = cells.map(({ column, row, x, y }, cell) => {
    const by = sourceOf(cell);
    const edge = [0, 0, 0];
    let shown = 0;
    for (const { across, down, share } of Square) {
      if (!inside(level, x + across, y + down)) continue;
      const at = (y + down) * width + x + across;
      if (marks[at] === Pixel.hole) continue;
      const off = Math.hypot(
        ...Channels.map(
          (channel) =>
            colors[at * 3 + channel]! - colors[(at + by) * 3 + channel]!,
        ),
      );
      const trust = share / (1 + (off / ToneSlack) ** 4);
      shown += trust;
      for (const channel of Channels) {
        edge[channel]! +=
          trust *
          (colors[at * 3 + channel]! - colors[(at + by) * 3 + channel]!);
      }
    }
    const beside = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].flatMap(([i, j]) => {
      const other = fill.cellAt(column + i!, row + j!);
      if (other < 0) return [];
      const than = sourceOf(other);
      const sums = [0, 0, 0];
      let count = 0;
      for (const { across, down } of Square) {
        // Where the two lie over each other.
        if ((i !== 0 && i! * across <= 0) || (j !== 0 && j! * down <= 0))
          continue;
        if (!inside(level, x + across, y + down)) continue;
        const at = (y + down) * width + x + across;
        count += 1;
        for (const channel of Channels) {
          sums[channel]! +=
            colors[(at + than) * 3 + channel]! -
            colors[(at + by) * 3 + channel]!;
        }
      }
      return count > 0 ? [{ other, by: sums.map((sum) => sum / count) }] : [];
    });
    return { edge, shown, beside };
  });
  for (let round = 0; round < Rounds; round++) {
    links.forEach(({ edge, shown, beside }, cell) => {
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
    });
  }
  return changes;
}
