import type { PicturePolicy } from "./picture-policy";
import type { Blend } from "./picture-source";

/** How bright the parts of a color look, from red to blue. */
const Weights = [0.2126, 0.7152, 0.0722] as const;

/** Red, green, blue and how solid each pixel is, up to 255. */
type Pixels = ArrayLike<number>;

const lightAt = (pixels: Pixels, at: number): number =>
  Weights.reduce((sum, by, part) => sum + by * pixels[at * 4 + part]!, 0) / 255;

const isClearAt = (pixels: Pixels, at: number): boolean =>
  pixels[at * 4 + 3]! < 128;

/**
 * How a picture most likely goes over a photo. Light leaks and dust are on
 * black, ink and paper on white, and frames have a hole.
 */
export function guessBlend(
  pixels: Pixels,
  { dark, bright, clear }: Omit<PicturePolicy, "sizes" | "strength">,
): Blend {
  const all = Array.from({ length: pixels.length / 4 }, (_, at) => at);
  const holes = all.filter((at) => isClearAt(pixels, at));
  if (holes.length > clear * all.length) return "cover";
  const light =
    all.reduce((sum, at) => sum + lightAt(pixels, at), 0) / all.length;
  if (light < dark) return "lighten";
  return light > bright ? "darken" : "texture";
}
