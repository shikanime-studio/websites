import type { BodyPoints } from "../find/bodies";
import type { Place } from "../find/faces";

/** What the numbers of the model of body points mean. */

/** Pixels of a picture for the model, along each of its sides. */
export const BodySide = 256;
/** 33 of the body, and then two that say how it lies. */
export const BodyPointCount = 35;
/** Of each point: across, down, near, how surely it shows, and is there. */
export const NumbersOfPoint = 5;

const shareOf = (level: number) => 1 / (1 + Math.exp(-level));

/** How sure it is that there is someone, it says as a share already. */
export function toBodyPoints(
  numbers: ArrayLike<number>,
  sure: ArrayLike<number>,
): BodyPoints {
  const numberOf = (point: number, which: number) =>
    numbers[point * NumbersOfPoint + which] ?? Number.NaN;
  const all = Array.from({ length: BodyPointCount }, (_, point) => point);
  const points = all.map((point): Place => [
    numberOf(point, 0) / BodySide,
    numberOf(point, 1) / BodySide,
  ]);
  const isWhole = points.every((point) => point.every(Number.isFinite));
  return {
    points,
    shown: all.map((point) => shareOf(numberOf(point, 3))),
    score: isWhole ? (sure[0] ?? 0) : 0,
  };
}
