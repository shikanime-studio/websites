import type { Blemish } from "@shikanime-studio/people";
import { Full } from "@shikanime-studio/images/people";

/** How much of something is at each place of a photo. */
export interface Cover {
  readonly width: number;
  readonly height: number;
  readonly cover: Uint8Array;
}

/** A picture that is clear wherever there is less than half of it. */
export function onlyWhere(
  { width, height, data }: Blemish.Picture,
  { cover, ...map }: Cover,
): Blemish.Picture {
  const left = new Uint8ClampedArray(data);
  for (let y = 0; y < height; y++) {
    const row = Math.floor((y / height) * map.height) * map.width;
    for (let x = 0; x < width; x++) {
      const column = Math.floor((x / width) * map.width);
      if (cover[row + column]! * 2 > Full) continue;
      left[(y * width + x) * 4 + 3] = 0;
    }
  }
  return { width, height, data: left };
}
