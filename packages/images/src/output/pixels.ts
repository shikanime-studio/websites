import type { Pixels } from "../engine/passes/deliver";
import type { Bytes } from "./bytes";
import type { Depth } from "./formats";

/** From the pixels that the GPU gives to those of a file. */

/** Colors of a pixel, with opacity as the fourth. */
export type Channels = 3 | 4;

/** Leaves opacity out, when there are only 3. */
export function pickChannels<A extends Pixels>(
  pixels: A,
  channels: Channels,
): A;
export function pickChannels(pixels: Pixels, channels: Channels): Pixels {
  if (channels === 4) return pixels;
  const count = pixels.length / 4;
  const picked =
    pixels instanceof Uint16Array
      ? new Uint16Array(count * 3)
      : new Float32Array(count * 3);
  for (let from = 0, to = 0; from < pixels.length; from += 4) {
    picked[to++] = pixels[from]!;
    picked[to++] = pixels[from + 1]!;
    picked[to++] = pixels[from + 2]!;
  }
  return picked;
}

/** From 16 bits to the closest number of fewer. */
export const toDepth = (value: number, depth: Depth): number =>
  Math.round((value * (2 ** depth - 1)) / 0xffff);

export const toBytes = (pixels: Uint16Array): Bytes =>
  Uint8Array.from(pixels, (value) => toDepth(value, 8));

/** Each number with its highest byte first, or in one byte for a `depth` of 8. */
export function toFileBytes(pixels: Pixels, depth: Depth): Bytes {
  if (pixels instanceof Float32Array) {
    const bytes = new Uint8Array(pixels.byteLength);
    const view = new DataView(bytes.buffer);
    pixels.forEach((value, i) => view.setFloat32(i * 4, value));
    return bytes;
  }
  if (depth === 8) return toBytes(pixels);
  const bytes = new Uint8Array(pixels.length * 2);
  for (let i = 0; i < pixels.length; i++) {
    const value = pixels[i]!;
    bytes[i * 2] = value >> 8;
    bytes[i * 2 + 1] = value & 0xff;
  }
  return bytes;
}
