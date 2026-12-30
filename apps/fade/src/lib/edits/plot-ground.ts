import type { Ground } from "@shikanime-studio/images";

/**
 * The colors behind a plot as the pixels of a picture, row by row from the top.
 * Each has the color of its middle.
 */
export function groundPixels(ground: Ground, width: number, height: number) {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const color = ground((column + 0.5) / width, 1 - (row + 0.5) / height);
      const at = (row * width + column) * 4;
      pixels.set([...color.map((value) => value * 255), 255], at);
    }
  }
  return pixels;
}
