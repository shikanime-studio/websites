import type { Size } from "../passes/framing";

/** A copy of a photo with a hole in it, and the squares that cover the hole. */

/** What to do with a pixel: leave it, not copy it, or fill it as well. */
export const Pixel = { known: 0, barred: 1, hole: 2 } as const;

/** Pixels from the middle of a square to the next, and to its own edges. */
export const CellStep = 4;
export const Channels = [0, 1, 2] as const;

export interface Level extends Size {
  /** Red, green and blue of each pixel, as they are encoded. */
  readonly colors: Float32Array;
  readonly marks: Uint8Array;
}

/** Whether a place is on the picture. */
export const inside = ({ width, height }: Size, x: number, y: number) =>
  x >= 0 && y >= 0 && x < width && y < height;

/** Half the size. One pixel of a hole makes the whole of its place one. */
export function halve({ width, height, colors, marks }: Level): Level {
  const size = { width: width >> 1, height: height >> 1 };
  const smaller = {
    ...size,
    colors: new Float32Array(size.width * size.height * 3),
    marks: new Uint8Array(size.width * size.height),
  };
  for (let y = 0; y < size.height; y++) {
    for (let x = 0; x < size.width; x++) {
      const at = y * size.width + x;
      for (const [across, down] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ] as const) {
        const from = (y * 2 + down) * width + x * 2 + across;
        smaller.marks[at] = Math.max(smaller.marks[at]!, marks[from]!);
        for (const channel of Channels) {
          smaller.colors[at * 3 + channel]! += colors[from * 3 + channel]! / 4;
        }
      }
    }
  }
  return smaller;
}

/** About how wide a hole is where it is widest, in pixels. */
export function thickness({ width, height, marks }: Level): number {
  // How far each pixel is from the nearest that is known, there and back.
  const away = new Float32Array(width * height);
  const near = (x: number, y: number) =>
    inside({ width, height }, x, y) ? away[y * width + x]! : Infinity;
  let most = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      away[y * width + x] =
        marks[y * width + x] === Pixel.hole
          ? Math.min(near(x - 1, y), near(x, y - 1), width + height) + 1
          : 0;
    }
  }
  for (let y = height - 1; y >= 0; y--) {
    for (let x = width - 1; x >= 0; x--) {
      const at = y * width + x;
      away[at] = Math.min(away[at]!, near(x + 1, y) + 1, near(x, y + 1) + 1);
      most = Math.max(most, away[at]!);
    }
  }
  return most * 2;
}

/** How much of a square a pixel at this distance from its middle gets. */
const share = (away: number) => Math.max(0, 1 - Math.abs(away) / CellStep);

/**
 * The pixels of a square, from its middle, and how much each gets of it. Those of
 * the squares that lie over a pixel add up to one.
 */
export const Square = Array.from(
  { length: 2 * CellStep - 1 },
  (_, i) => i - CellStep + 1,
)
  .flatMap((down, _, all) => all.map((across) => ({ across, down })))
  .map((at) => ({ ...at, share: share(at.across) * share(at.down) }));
