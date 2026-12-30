import { Schema } from "effect";

/**
 * What a lens does to a photo, as the camera wrote it down. Its own JPEG is
 * already corrected with this; the sensor data is not.
 */

/**
 * Pairs of a distance and a value. A distance is from the middle of the photo,
 * where the corners are at 1. Between two pairs, a value goes from one to the
 * other; before the first and past the last, it stays.
 */
const CurveSchema = Schema.Array(Schema.Tuple([Schema.Finite, Schema.Finite]));
export type LensCurve = typeof CurveSchema.Type;

export const LensProfileSchema = Schema.Struct({
  /** How much further out, as a fraction, a place of the scene landed. */
  distortion: CurveSchema,
  /** How much further out red and blue landed than green. */
  red: CurveSchema,
  blue: CurveSchema,
  /** The fraction of the light that arrived. */
  light: CurveSchema,
});
export type LensProfile = typeof LensProfileSchema.Type;

/** What a file says about the lens: nothing, or something, or nonsense. */
export interface LensReading {
  readonly lens?: LensProfile | undefined;
  readonly isLensDamaged: boolean;
}

export const NoLens: LensReading = { isLensDamaged: false };
export const DamagedLens: LensReading = { isLensDamaged: true };

/** More than any lens does: the numbers must mean something else. */
export const LensLimits = {
  distortion: [-0.3, 0.3],
  fringe: [-0.0125, 0.0125],
  light: [0.1, 1.5],
} as const;

/** The value of a curve at a distance. */
export function curveValue(curve: LensCurve, distance: number): number {
  const next = curve.findIndex(([at]) => at >= distance);
  if (next === -1) return curve.at(-1)?.[1] ?? 0;
  const [end, last] = curve[next]!;
  const [start, first] = curve[Math.max(0, next - 1)]!;
  if (end === start) return last;
  return first + ((last - first) * (distance - start)) / (end - start);
}

/** Whether a lens could do this. */
export const isPlausible = (
  curve: LensCurve,
  [least, most]: readonly [number, number],
): boolean => curve.every(([, value]) => value >= least && value <= most);

/** Nothing happens in the middle, which not every camera writes down. */
export const fromMiddle = (curve: LensCurve, value: number): LensCurve =>
  curve[0] && curve[0][0] > 0 ? [[0, value], ...curve] : curve;
