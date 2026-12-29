import type { Size } from "../passes/framing";
import type { FillCell } from "./cells";
import { Channels, halve, thickness } from "./level";
import { LevelFill } from "./level-fill";
import { matchTones } from "./tones";

/**
 * Finds what an object of a photo can be covered with: for each place of it,
 * which other place of the photo goes on best with what is around it. There is
 * no model in it, so it shows nothing that the photo does not have.
 *
 * It starts with a small copy of the photo, in which each small square of the
 * hole is compared with every other place. In larger copies it only looks
 * around what it had found. The squares overlap, and each fades into the next.
 */

/** A photo in bytes: red, green, blue and one more for each pixel. */
export interface FillPicture extends Size {
  readonly data: Uint8ClampedArray;
}

/** A hole that is this wide at the most is where it starts. */
const Coarsest = 14;
/** Smaller than this, hardly any place would be free of what stands about. */
const LeastSide = 32;
/** How many squares and places to compare at the most, to be done in a second. */
const MostPairs = 2_500_000;

const isTooLarge = ({ cells, level }: LevelFill) =>
  (thickness(level) > Coarsest &&
    Math.min(level.width, level.height) >= 2 * LeastSide) ||
  cells.length * level.width * level.height > MostPairs;

/**
 * What covers the hole of a picture. `marks` has a `Pixel` for each of its
 * pixels. Without a place to copy from, there is none.
 */
export function findFill(
  { width, height, data }: FillPicture,
  marks: Uint8Array,
): readonly FillCell[] {
  const colors = new Float32Array(width * height * 3);
  for (let at = 0; at < width * height; at++) {
    for (const channel of Channels) {
      colors[at * 3 + channel] = data[at * 4 + channel]!;
    }
  }
  let smallest = new LevelFill({ width, height, colors, marks });
  if (!smallest.hasSources) return [];
  const larger: LevelFill[] = [];
  while (isTooLarge(smallest)) {
    const next = new LevelFill(halve(smallest.level));
    if (!next.hasSources) break;
    larger.unshift(smallest);
    smallest = next;
  }
  smallest.start();
  const last = larger.reduce((smaller, fill) => {
    fill.goOn(smaller);
    return fill;
  }, smallest);
  const changes = matchTones(last);
  return last.cells.map(({ column, row }, cell) => ({
    ...{ column, row },
    ...{ across: last.offsets[cell * 2]!, down: last.offsets[cell * 2 + 1]! },
    change: [
      changes[cell * 3]! / 255,
      changes[cell * 3 + 1]! / 255,
      changes[cell * 3 + 2]! / 255,
    ],
  }));
}
