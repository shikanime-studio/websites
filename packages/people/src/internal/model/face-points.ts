import type { FacePoints, Place } from "../find/faces";

/** What the model of face points is given, and what its numbers mean. */

/** Pixels of a picture for the model, along each of its sides. */
export const FaceSide = 256;
const Points = 478;

/** Red, green and blue of each pixel, from 0 to 1. */
export function toFaceInput(pixels: Uint8ClampedArray): Float32Array {
  const count = pixels.length / 4;
  const input = new Float32Array(count * 3);
  for (let at = 0; at < count; at++) {
    for (let channel = 0; channel < 3; channel++) {
      input[at * 3 + channel] = pixels[at * 4 + channel]! / 255;
    }
  }
  return input;
}

/**
 * Its answers are three numbers for each point, of which the third is how near
 * it is, and then how sure it is that there is a face, on a scale without ends.
 */
export function toFacePoints(
  numbers: ArrayLike<number>,
  sure: ArrayLike<number>,
): FacePoints {
  const points = Array.from({ length: Points }, (_, i): Place => [
    numbers[i * 3]! / FaceSide,
    numbers[i * 3 + 1]! / FaceSide,
  ]);
  const isWhole = points.every((point) => point.every(Number.isFinite));
  return { points, score: isWhole ? 1 / (1 + Math.exp(-sure[0]!)) : 0 };
}
