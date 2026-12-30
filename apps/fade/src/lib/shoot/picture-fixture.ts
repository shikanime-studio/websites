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

/** Large tiles of any colors, as few or many things may be in a photo. */
export const anyTiles = fc
  .array(fc.tuple(fc.nat(255), fc.nat(255), fc.nat(255)), {
    minLength: 16,
    maxLength: 16,
  })
  .map(
    (colors) =>
      (across: number, down: number): Color =>
        colors[
          Math.min(3, Math.floor(down * 4)) * 4 +
            Math.min(3, Math.floor(across * 4))
        ]!,
  );
