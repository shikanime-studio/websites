import type { Light } from "./light";

/** How good a photo is, as far as it can be measured. Taste can't be. */

/** What quality is told by. */
export interface Measured {
  readonly sharpness: number | null;
  readonly eyes: readonly number[] | null;
  readonly light: Light;
}

/** Below this, even the best edges take some five pixels. */
export const BlurryBelow = 0.2;
/** Eyes of who smiles or looks down are narrow too, but not as much. */
export const ClosedBelow = 0.12;

export const isBlurry = ({ sharpness }: Pick<Measured, "sharpness">): boolean =>
  sharpness !== null && sharpness < BlurryBelow;

export const hasClosedEyes = ({ eyes }: Pick<Measured, "eyes">): boolean =>
  eyes?.some((open) => open < ClosedBelow) ?? false;

/** Whether nothing was found that spoils a photo. */
export const isFine = (photo: Measured): boolean =>
  !isBlurry(photo) && !hasClosedEyes(photo);

/** An edge can't be much steeper in what a camera takes. */
const SharpFrom = 0.7;
/** Eyes that are open so far are wide open. */
const OpenFrom = 0.3;
/** A night or a white wall has this much, and nothing is wrong with it. */
const ClippedFrom = 0.05;
const ClippedTo = 0.5;
/** A photo with less between its darks and brights looks flat. */
const FullRange = 0.7;

/** Where a value is between two others, from 0 to 1. */
const between = (from: number, to: number, value: number): number =>
  Math.max(0, Math.min(1, (value - from) / (to - from)));

/** What each counts for. Sharpness is what an edit can't bring back. */
const Weights = { sharp: 0.55, eyes: 0.15, clipped: 0.2, range: 0.1 } as const;

/** What a photo with a fault can have at most, and one without at least. */
const Divide = 0.4;

/**
 * From 0 to 1. One without a fault always has more than one with one. What is
 * not known, such as the eyes in a landscape, counts neither way.
 */
export function qualityOf(photo: Measured): number {
  const { sharpness, eyes, light } = photo;
  const parts: ReadonlyArray<readonly [weight: number, value: number]> = [
    ...(sharpness === null
      ? []
      : [[Weights.sharp, between(0, SharpFrom, sharpness)] as const]),
    // It is the one with the narrowest eyes that spoils a group.
    ...(eyes && eyes.length > 0
      ? [[Weights.eyes, between(0, OpenFrom, Math.min(...eyes))] as const]
      : []),
    [
      Weights.clipped,
      1 - between(ClippedFrom, ClippedTo, light.black + light.white),
    ],
    [Weights.range, between(0, FullRange, light.range)],
  ];
  const weights = parts.reduce((sum, [weight]) => sum + weight, 0);
  const score =
    parts.reduce((sum, [weight, value]) => sum + weight * value, 0) / weights;
  return isFine(photo) ? Divide + (1 - Divide) * score : Divide * 0.99 * score;
}

/** The same as people read it. */
export const outOfHundred = (quality: number): number =>
  Math.round(quality * 100);
