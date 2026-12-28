import type { Layers } from "./likeness";
import { Schema } from "effect";
import { areAlike, layersOf, LookLength, setsOf } from "./likeness";

/** What was found in the photos of a shoot, and what that says of each. */

export const FindingsSchema = Schema.Struct({
  /** Nothing when there was no edge to tell by. */
  sharpness: Schema.NullOr(Schema.Finite),
  /** How far each person's eyes are open, or nothing when no one looked. */
  eyes: Schema.NullOr(Schema.Array(Schema.Finite)),
  look: Schema.Uint8Array.check(
    Schema.makeFilter(({ length }) => length === LookLength),
  ),
  /** The width as a part of the height. */
  ratio: Schema.Finite.check(Schema.isGreaterThan(0)),
});
export type Findings = typeof FindingsSchema.Type;

/** Below this, even the best edges take some five pixels. */
export const BlurryBelow = 0.2;
/** Eyes of who smiles or looks down are narrow too, but not as much. */
export const ClosedBelow = 0.12;

export const isBlurry = ({ sharpness }: Findings): boolean =>
  sharpness !== null && sharpness < BlurryBelow;

export const hasClosedEyes = ({ eyes }: Findings): boolean =>
  eyes?.some((open) => open < ClosedBelow) ?? false;

/** Whether nothing was found that spoils a photo. */
const isFine = (findings: Findings): boolean =>
  !isBlurry(findings) && !hasClosedEyes(findings);

/** What photos can be chosen by, in the order they are listed. */
export const Kinds = ["best", "similar", "blurry", "closed"] as const;
export type Kind = (typeof Kinds)[number];

/** The photos of each kind, by their places in the shoot. */
export type Sorted = Readonly<Record<Kind, readonly number[]>> & {
  /** Those that show nearly the same, with at least two in each. */
  readonly sets: ReadonlyArray<readonly number[]>;
};

/** A photo on its side is another photo. */
const MostStretched = 1.1;

interface Compared {
  readonly layers: Layers;
  readonly ratio: number;
}

const isSimilar = (a: Compared, b: Compared): boolean =>
  Math.max(a.ratio / b.ratio, b.ratio / a.ratio) < MostStretched &&
  areAlike(a.layers, b.layers);

/**
 * Sorts a shoot, whose photos are in the order they were taken. What was not
 * checked is in no kind. The best are those that nothing spoils, and only the
 * sharpest of those that are similar.
 */
export function sortShoot(shoot: ReadonlyArray<Findings | undefined>): Sorted {
  const checked = shoot.flatMap((findings, index) =>
    findings ? [{ findings, index }] : [],
  );
  const placesOf = (is: (findings: Findings) => boolean) =>
    checked.flatMap(({ findings, index }) => (is(findings) ? [index] : []));
  const compared = checked.map(({ findings: { look, ratio } }) => ({
    ...{ layers: layersOf(look), ratio },
  }));
  const sets = setsOf(compared, isSimilar).map((set) =>
    set.map((place) => checked[place]!.index),
  );
  const sharpness = (index: number) => shoot[index]?.sharpness ?? 0;
  const lesser = new Set(
    sets.flatMap((set) => {
      const fine = set.filter((index) => isFine(shoot[index]!));
      if (fine.length === 0) return [];
      const best = fine.reduce((a, b) => (sharpness(b) > sharpness(a) ? b : a));
      return set.filter((index) => index !== best);
    }),
  );
  return {
    sets,
    similar: sets.flat().sort((a, b) => a - b),
    blurry: placesOf(isBlurry),
    closed: placesOf(hasClosedEyes),
    best: placesOf(isFine).filter((index) => !lesser.has(index)),
  };
}
