import type { LensCurve, LensReading } from "../sensor/lens-profile";
import {
  DamagedLens,
  fromMiddle,
  isPlausible,
  LensLimits,
  NoLens,
} from "../sensor/lens-profile";

export const LensTag = { distortion: 0xf00b, fringe: 0xf00f, light: 0xf010 };

/**
 * A list of a tag: a number of the lens, then distances, then as many values
 * for each of `count` curves. Newer cameras add one more number.
 */
function readCurves(
  numbers: readonly number[] | undefined,
  count: number,
  /** What stands for 1. */
  unit: number,
  limits: readonly [number, number],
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
  return curves.every((curve) => isPlausible(curve, limits)) ? curves : null;
}

/** What the sensor block says about the lens, if it makes sense. */
export function readLens(
  entries: ReadonlyMap<number, readonly number[]>,
): LensReading {
  const lists = Object.values(LensTag).map((tag) => entries.get(tag));
  // With a lens that says nothing of itself, there are zeros or no lists.
  if (!lists.some((list) => list?.some((number) => number !== 0))) {
    return NoLens;
  }
  const { distortion: bend, fringe: colors, light: falloff } = LensTag;
  const distortion = readCurves(
    entries.get(bend),
    1,
    100,
    LensLimits.distortion,
  );
  const fringe = readCurves(entries.get(colors), 2, 1, LensLimits.fringe);
  const light = readCurves(entries.get(falloff), 1, 100, LensLimits.light);
  if (!distortion || !fringe || !light) return DamagedLens;
  const lens = {
    distortion: fromMiddle(distortion[0]!, 0),
    red: fringe[0]!,
    blue: fringe[1]!,
    light: fromMiddle(light[0]!, 1),
  };
  return { lens, isLensDamaged: false };
}
