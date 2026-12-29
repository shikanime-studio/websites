import type { FillCell } from "./cells";
import type { FillPicture } from "./find-fill";
import * as fc from "fast-check";
import { CellStep, Pixel, Square } from "./level";

/** Pictures with a hole in them, of which it is known what was there. */

export interface Scene {
  readonly picture: FillPicture;
  readonly marks: Uint8Array;
  /** The green of each pixel, without what is in the hole. */
  readonly truth: Float32Array;
}

const Width = 96;
const Height = 72;

/** A wall and a floor in even light, with something dark in front of them. */
export const scenes: fc.Arbitrary<Scene> = fc
  .record({
    ...{
      wall: fc.integer({ min: 120, max: 200 }),
      floor: fc.integer({ min: 30, max: 90 }),
    },
    /** How much darker it gets from one side to the other. */
    fall: fc.integer({ min: -40, max: 40 }),
    line: fc.integer({ min: 24, max: 48 }),
    ...{
      x: fc.integer({ min: 30, max: 60 }),
      wide: fc.integer({ min: 4, max: 12 }),
    },
    ...{
      top: fc.integer({ min: 6, max: 20 }),
      high: fc.integer({ min: 10, max: 46 }),
    },
  })
  .map(({ wall, floor, fall, line, x: left, wide, top, high }) => {
    const truth = new Float32Array(Width * Height);
    const marks = new Uint8Array(Width * Height);
    const data = new Uint8ClampedArray(Width * Height * 4).fill(255);
    truth.forEach((_, at) => {
      const [x, y] = [at % Width, Math.floor(at / Width)];
      truth[at] = (y < line ? wall : floor) + (fall * x) / Width;
      const isIn = x >= left && x < left + wide && y >= top && y < top + high;
      if (isIn) marks[at] = Pixel.hole;
      data.fill(isIn ? 8 : truth[at]!, at * 4, at * 4 + 3);
    });
    return { picture: { width: Width, height: Height, data }, marks, truth };
  });

/** The green of each pixel once the squares are laid over the hole. */
export function cover(
  { picture: { width, height, data }, marks }: Scene,
  cells: readonly FillCell[],
): Float32Array {
  const greens = Float32Array.from(marks, (mark, at) =>
    mark === Pixel.hole ? 0 : data[at * 4 + 1]!,
  );
  for (const { column, row, across, down, change } of cells) {
    for (const by of Square) {
      const x = column * CellStep + by.across;
      const y = row * CellStep + by.down;
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      const at = y * width + x;
      if (marks[at] !== Pixel.hole) continue;
      const from = at + down * width + across;
      greens[at]! += by.share * (data[from * 4 + 1]! + change[1] * 255);
    }
  }
  return greens;
}
