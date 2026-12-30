import type { Blemish } from "@shikanime-studio/people";
import { Schema } from "effect";

/** What the light of a picture says of how well it was exposed. */

const Part = Schema.Finite.check(Schema.isBetween({ minimum: 0, maximum: 1 }));

export const LightSchema = Schema.Struct({
  /** The part of the picture that is plain black, and that is plain white. */
  black: Part,
  white: Part,
  /** How far its darks are from its brights, without the few at both ends. */
  range: Part,
});
export type Light = typeof LightSchema.Type;

const Levels = 256;
/** Cameras seldom reach the very ends. */
const BlackUpTo = 3;
const WhiteFrom = 252;
/** So much at each end is not counted: a lamp, or a hole. */
const Ends = 0.02;

/** The level below which this part of all pixels is. */
function levelAt(counts: Uint32Array, total: number, part: number): number {
  let seen = 0;
  for (let level = 0; level < Levels; level++) {
    seen += counts[level]!;
    if (seen > part * total) return level;
  }
  return Levels - 1;
}

export function lightOf({ width, height, data }: Blemish.Picture): Light {
  const counts = new Uint32Array(Levels);
  const total = width * height;
  for (let i = 0; i < total; i++) {
    const at = i * 4;
    const brightness =
      0.299 * data[at]! + 0.587 * data[at + 1]! + 0.114 * data[at + 2]!;
    counts[Math.min(Levels - 1, Math.round(brightness))]!++;
  }
  const sum = (from: number, to: number) =>
    counts.subarray(from, to).reduce((all, count) => all + count, 0) / total;
  return {
    black: sum(0, BlackUpTo + 1),
    white: sum(WhiteFrom, Levels),
    range:
      (levelAt(counts, total, 1 - Ends) - levelAt(counts, total, Ends)) /
      (Levels - 1),
  };
}
