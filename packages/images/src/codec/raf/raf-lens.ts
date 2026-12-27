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

export const LensTag = { distortion: 0xf00b, fringe: 0xf00f, light: 0xf010 };

/** More than any lens does: the numbers must mean something else. */
const Limits = {
  distortion: [-0.3, 0.3],
  fringe: [-0.02, 0.02],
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

/**
 * A list of a tag: a number of the lens, then distances, then as many values
 * for each of `count` curves. Newer cameras add one more number.
 */
function readCurves(
  numbers: readonly number[] | undefined,
  count: number,
  /** What stands for 1. */
  unit: number,
  [least, most]: readonly [number, number],
): LensCurve[] | null {
  if (!numbers) return null;
  const length = Math.floor((numbers.length - 1) / (count + 1));
  const group = (index: number) =>
    numbers.slice(1 + index * length, 1 + (index + 1) * length);
  const distances = group(0);
  const isRising = distances.every(
    (at, i) => at >= 0 && at < 2 && (i === 0 || at > distances[i - 1]!),
  );
  if (length < 2 || !isRising) return null;
  const curves = Array.from({ length: count }, (_, curve) =>
    group(curve + 1).map((value, i) => [distances[i]!, value / unit] as const),
  );
  const isPlausible = curves
    .flat()
    .every(([, value]) => value >= least && value <= most);
  return isPlausible ? curves : null;
}

/** Nothing happens in the middle, which newer cameras do not write down. */
const fromMiddle = (curve: LensCurve, value: number): LensCurve =>
  curve[0]![0] > 0 ? [[0, value], ...curve] : curve;

/** What the sensor block says about the lens, if it makes sense. */
export function readLens(
  entries: ReadonlyMap<number, readonly number[]>,
): LensProfile | undefined {
  const { distortion: bend, fringe: colors, light: falloff } = LensTag;
  const distortion = readCurves(entries.get(bend), 1, 100, Limits.distortion);
  const fringe = readCurves(entries.get(colors), 2, 1, Limits.fringe);
  const light = readCurves(entries.get(falloff), 1, 100, Limits.light);
  if (!distortion || !fringe || !light) return undefined;
  return {
    distortion: fromMiddle(distortion[0]!, 0),
    red: fringe[0]!,
    blue: fringe[1]!,
    light: fromMiddle(light[0]!, 1),
  };
}
