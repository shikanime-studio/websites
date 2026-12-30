import type { LensCurve, LensReading } from "../sensor/lens-profile";
import type { TiffDirectory } from "../tiff-directory";
import {
  DamagedLens,
  fromMiddle,
  isPlausible,
  LensLimits,
  NoLens,
} from "../sensor/lens-profile";
import { ArwTag } from "./arw";

/**
 * Lists of a tag: how many numbers follow, then as many for each of `count`
 * curves, at even steps from the middle to a corner. How the numbers are meant
 * was found out by the people of darktable.
 */
function readCurves(
  numbers: readonly number[] | undefined,
  count: number,
  valueOf: (number: number) => number,
): LensCurve[] | null {
  const [total = 0, ...all] = numbers ?? [];
  const length = total / count;
  if (!Number.isInteger(length) || length < 2 || all.length < total) {
    return null;
  }
  return Array.from({ length: count }, (_, curve) =>
    all
      .slice(curve * length, (curve + 1) * length)
      .map((number, i) => [(i + 0.5) / (length - 1), valueOf(number)] as const),
  );
}

const distortionOf = (number: number): number => number / 2 ** 14;
const fringeOf = (number: number): number => number / 2 ** 21;
const lightOf = (number: number): number =>
  2 ** (0.5 - 2 ** (number / 2 ** 13 - 1));

const LensTags = [ArwTag.distortion, ArwTag.fringe, ArwTag.light];

/** What the camera says about the lens, if it makes sense. */
export function readArwLens({
  tags,
  damaged,
}: Pick<TiffDirectory, "damaged" | "tags">): LensReading {
  if (LensTags.some((tag) => damaged.has(tag))) return DamagedLens;
  // With a lens that says nothing of itself, there are zeros or no lists.
  const lists = LensTags.map((tag) => tags.get(tag));
  if (!lists.some((list) => list?.some((number) => number !== 0))) {
    return NoLens;
  }
  const bend = readCurves(tags.get(ArwTag.distortion), 1, distortionOf);
  const colors = readCurves(tags.get(ArwTag.fringe), 2, fringeOf);
  const falloff = readCurves(tags.get(ArwTag.light), 1, lightOf);
  const [distortion] = bend ?? [];
  const [red, blue] = colors ?? [];
  const [light] = falloff ?? [];
  if (!distortion || !red || !blue || !light) return DamagedLens;
  const isKnown =
    isPlausible(distortion, LensLimits.distortion) &&
    isPlausible([...red, ...blue], LensLimits.fringe) &&
    isPlausible(light, LensLimits.light);
  if (!isKnown) return DamagedLens;
  const lens = {
    distortion: fromMiddle(distortion, 0),
    ...{ red, blue },
    light: fromMiddle(light, 1),
  };
  return { lens, isLensDamaged: false };
}
