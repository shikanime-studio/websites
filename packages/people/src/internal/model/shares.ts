import type { PhotoPart } from "@shikanime-studio/images/people";
import type { PartGrids } from "../find/part-map";
import { PhotoParts } from "@shikanime-studio/images/people";

/** How the numbers of the parts model become shares of parts. */

/** Pixels of a picture for the model, along each of its sides. */
export const LookSide = 256;
const Pixels = LookSide * LookSide;

/** What the model tells of each pixel, in its order. */
export const ModelParts = [
  "backdrop",
  "hair",
  "body",
  "face",
  "clothes",
  "things",
] as const satisfies readonly PhotoPart[];

/**
 * What the model is given: red, green and blue of each pixel, from -1 to 1. With
 * colors from 0 to 1 it answers too, but takes dark clothes for the backdrop.
 */
export function toInput(pixels: Uint8ClampedArray): Float32Array {
  const input = new Float32Array(Pixels * 3);
  for (let at = 0; at < Pixels; at++) {
    for (let channel = 0; channel < 3; channel++) {
      input[at * 3 + channel] = pixels[at * 4 + channel]! / 127.5 - 1;
    }
  }
  return input;
}

const Count = ModelParts.length;

/** The scores of each pixel as shares, which add up to 1 (a softmax). */
export function toShares(scores: ArrayLike<number>): PartGrids {
  const shares = new Float32Array(Pixels * Count);
  const starts = ModelParts.map((part) => PhotoParts.indexOf(part) * Pixels);
  for (let at = 0; at < Pixels; at++) {
    const first = at * Count;
    let largest = -Infinity;
    for (let i = 0; i < Count; i++) {
      largest = Math.max(largest, scores[first + i]!);
    }
    let total = 0;
    for (let i = 0; i < Count; i++) {
      total += Math.exp(scores[first + i]! - largest);
    }
    for (let i = 0; i < Count; i++) {
      shares[starts[i]! + at] = Math.exp(scores[first + i]! - largest) / total;
    }
  }
  return { width: LookSide, height: LookSide, shares };
}
