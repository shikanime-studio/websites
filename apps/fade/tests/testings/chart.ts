import type { FolderFile } from "./folder";
import { Buffer } from "node:buffer";

/** Pictures of which a test knows every pixel. */

export type Pixel = readonly [number, number, number];

/** A photo without compression, in the color that is said of each place. */
export function bitmapFile(
  name: string,
  width: number,
  height: number,
  colorAt: (x: number, y: number) => Pixel,
): FolderFile {
  // A row takes a multiple of four bytes.
  const row = Math.ceil((width * 3) / 4) * 4;
  const bytes = Buffer.alloc(54 + row * height);
  bytes.write("BM");
  bytes.writeUInt32LE(bytes.length, 2);
  bytes.writeUInt32LE(54, 10);
  bytes.writeUInt32LE(40, 14);
  bytes.writeInt32LE(width, 18);
  // Negative: the first row is at the top.
  bytes.writeInt32LE(-height, 22);
  bytes.writeUInt16LE(1, 26);
  bytes.writeUInt16LE(24, 28);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = colorAt(x, y);
      bytes.set([b, g, r], 54 + y * row + x * 3);
    }
  }
  return { name, bytes };
}

/** One channel of a color, by its hue in turns, saturation and lightness. */
function channel(hue: number, saturation: number, light: number, n: number) {
  const k = (n + hue * 12) % 12;
  const reach = saturation * Math.min(light, 1 - light);
  return light - reach * Math.max(-1, Math.min(k - 3, 9 - k, 1));
}

function chartAt(x: number, y: number): Pixel {
  const saturation = x % 40 < 20 ? 0.8 : 0.4;
  const light = 0.08 + 0.84 * (y / 159) + ((x * 7 + y * 13) % 5) * 0.012;
  const of = (n: number) =>
    Math.round(255 * channel(x / 240, saturation, Math.min(1, light), n));
  return [of(0), of(8), of(4)];
}

/** Every hue from left to right, from dark to light, and a little rough. */
export const colorChart = bitmapFile("chart.bmp", 240, 160, chartAt);

/** The same upside down, which no place has in common with the chart. */
export const turnedChart = bitmapFile("turned.bmp", 240, 160, (x, y) =>
  chartAt(239 - x, 159 - y),
);

/** Every gray, from black on the left to white on the right. */
export const grayRamp = bitmapFile("ramp.bmp", 256, 160, (x) => [x, x, x]);
