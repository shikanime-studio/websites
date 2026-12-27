import type { Rgb, Size } from "@shikanime-studio/images";
import type { Point } from "../photos/zoom";

/** Which pixels are picked when pointing at a photo, as data. */

/** A finger or a mouse is not at one pixel, and one pixel may be noise. */
const Reach = 1;
/** Of a long stroke, no more than this many places are looked at. */
const MostPlaces = 60;

const evenly = <A>(items: readonly A[], most: number): readonly A[] =>
  items.length <= most
    ? items
    : Array.from(
        { length: most },
        (_, i) => items[Math.round((i / (most - 1)) * (items.length - 1))]!,
      );

/**
 * The colors at these places of a picture and right beside them. Places are
 * fractions of its sides, and those outside of it have none. `data` is red,
 * green, blue and alpha of each pixel.
 */
export function colorsNear(
  data: Uint8ClampedArray,
  { width, height }: Size,
  places: readonly Point[],
): Rgb[] {
  const pixels = new Set<number>();
  for (const { x, y } of evenly(places, MostPlaces)) {
    if (Math.min(x, y) < 0 || Math.max(x, y) >= 1) continue;
    const [column, row] = [Math.floor(x * width), Math.floor(y * height)];
    for (let down = -Reach; down <= Reach; down++) {
      for (let across = -Reach; across <= Reach; across++) {
        const [left, top] = [column + across, row + down];
        if (left < 0 || top < 0 || left >= width || top >= height) continue;
        pixels.add(top * width + left);
      }
    }
  }
  return Array.from(pixels, (pixel) => [
    data[pixel * 4]! / 255,
    data[pixel * 4 + 1]! / 255,
    data[pixel * 4 + 2]! / 255,
  ]);
}
