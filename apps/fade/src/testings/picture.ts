import type { Blemish } from "@shikanime-studio/people";
import * as fc from "fast-check";

type Color = readonly [number, number, number];

/** A picture whose pixels are what `colorAt` says, from 0 to 255. */
export function drawPicture(
  width: number,
  height: number,
  colorAt: (x: number, y: number) => Color,
): Blemish.Picture {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      data.set([...colorAt(x, y), 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

/** Four rows of four large tiles. */
export const tiled =
  (colors: readonly Color[]) =>
  (across: number, down: number): Color =>
    colors[
      Math.min(3, Math.floor(down * 4)) * 4 +
        Math.min(3, Math.floor(across * 4))
    ]!;

const tilesOf = (channel: fc.Arbitrary<number>) =>
  fc
    .array(fc.tuple(channel, channel, channel), {
      ...{ minLength: 16, maxLength: 16 },
    })
    .map(tiled);

/** Large tiles of any colors, as few or many things may be in a photo. */
export const anyTiles = tilesOf(fc.nat(255));

/** The same of colors that can't get any stronger, such as those of neon. */
export const fullTiles = tilesOf(fc.constantFrom(0, 255));
