import type { FillPolicy } from "../policy";

/**
 * Models change the colors of a picture a little all over, which would show at
 * the edge of what was painted. What they were not to change says by how much.
 */

const Channels = [0, 1, 2] as const;
type Shift = readonly [red: number, green: number, blue: number];

const Levels = 256;
/** What counts as not painted, of the red of the mask. */
const Unpainted = 8;

/** Pixels as red, green, blue and alpha in turns, from 0 to 255. */
type Pixels = Uint8ClampedArray;

/** The middle one of these differences, each counted from -255 on. */
function medianOf(counts: Uint32Array, total: number): number {
  let seen = 0;
  for (const [index, count] of counts.entries()) {
    seen += count;
    if (seen * 2 >= total) return index - (Levels - 1);
  }
  return 0;
}

/**
 * What to add to each color of the answer, so that it has those of the photo
 * where nothing was painted. All three have the same size.
 */
export function shiftOf(
  sent: Pixels,
  made: Pixels,
  mask: Pixels,
  { mostShift }: Pick<FillPolicy, "mostShift">,
): Shift {
  const counts = Channels.map(() => new Uint32Array(2 * Levels - 1));
  let total = 0;
  for (let at = 0; at < sent.length; at += 4) {
    if (mask[at]! > Unpainted) continue;
    total++;
    for (const channel of Channels) {
      const place = at + channel;
      counts[channel]![sent[place]! - made[place]! + Levels - 1]!++;
    }
  }
  const shiftIn = (channel: (typeof Channels)[number]) => {
    const middle = total === 0 ? 0 : medianOf(counts[channel]!, total);
    return Math.min(mostShift, Math.max(-mostShift, middle));
  };
  return [shiftIn(0), shiftIn(1), shiftIn(2)];
}

/** Adds it to every pixel, in place. */
export function shiftAll(pixels: Pixels, shift: Shift): void {
  for (let at = 0; at < pixels.length; at += 4) {
    for (const channel of Channels) pixels[at + channel]! += shift[channel];
  }
}
