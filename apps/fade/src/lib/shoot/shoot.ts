import type { Layers } from "./likeness";
import { Schema } from "effect";
import { LightSchema } from "./light";
import { areAlike, layersOf, LookLength, setsOf } from "./likeness";
import { hasClosedEyes, isBlurry, isFine, qualityOf } from "./quality";

/** What was found in the photos of a shoot, and what that says of each. */

const DigestLength = 64;

export const FindingsSchema = Schema.Struct({
  /** Nothing when there was no edge to tell by. */
  sharpness: Schema.NullOr(Schema.Finite),
  /** How far each person's eyes are open, or nothing when no one looked. */
  eyes: Schema.NullOr(Schema.Array(Schema.Finite)),
  light: LightSchema,
  look: Schema.Uint8Array.check(
    Schema.makeFilter(({ length }) => length === LookLength),
  ),
  /** The width as a part of the height. */
  ratio: Schema.Finite.check(Schema.isGreaterThan(0)),
  /** The same for files that are the same to the last byte. */
  digest: Schema.String.check(
    Schema.makeFilter(({ length }) => length === DigestLength),
  ),
});
export type Findings = typeof FindingsSchema.Type;

/** What photos can be chosen by, in the order they are listed. */
export const Kinds = ["best", "similar", "copies", "blurry", "closed"] as const;
export type Kind = (typeof Kinds)[number];

/** Photos by their places in the shoot. */
const Places = Schema.Array(Schema.Int);

/** The photos of each kind. */
export const SortedSchema = Schema.Struct({
  ...{ best: Places, similar: Places, copies: Places },
  ...{ blurry: Places, closed: Places },
  /** Those that show nearly the same, with at least two in each. */
  sets: Schema.Array(Places),
  /** How good each is, or nothing for what was not checked. */
  quality: Schema.Array(Schema.UndefinedOr(Schema.Finite)),
});
export type Sorted = typeof SortedSchema.Type;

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
 * checked is in no kind. Of the same file twice, all but the first are copies.
 * The best are those that nothing spoils, and only the one of the highest
 * quality of those that are similar.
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
  const quality = shoot.map((findings) => findings && qualityOf(findings));

  const digests = new Set<string>();
  const copies = placesOf(({ digest }) => {
    if (digests.has(digest)) return true;
    digests.add(digest);
    return false;
  });
  const lesser = new Set(copies);
  for (const set of sets) {
    const fine = set.filter(
      (index) => isFine(shoot[index]!) && !lesser.has(index),
    );
    if (fine.length === 0) continue;
    const best = fine.reduce((a, b) => (quality[b]! > quality[a]! ? b : a));
    for (const index of set) if (index !== best) lesser.add(index);
  }
  return {
    ...{ sets, quality, copies },
    similar: sets.flat().sort((a, b) => a - b),
    blurry: placesOf(isBlurry),
    closed: placesOf(hasClosedEyes),
    best: placesOf(isFine).filter((index) => !lesser.has(index)),
  };
}
