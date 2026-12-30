import type { Place } from "./faces";

/** Which side of the line from `a` to `b` a place is on, by its sign. */
export const sideOf = (a: Place, b: Place, [x, y]: Place): number =>
  (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);

/** Twice the area of a shape. Its sign is the way round that its line goes. */
export const areaOf = (shape: readonly Place[]): number =>
  shape.reduce((sum, [x, y], index) => {
    const [toX, toY] = shape[(index + 1) % shape.length]!;
    return sum + x * toY - toX * y;
  }, 0);

/** Where the line from `a` to `b` crosses, by how far from it each of them is. */
const crossing = (a: Place, b: Place, fromA: number, fromB: number): Place => {
  const share = fromA / (fromA - fromB);
  return [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share];
};

/**
 * The part of a shape that is inside another, which must not have any dents.
 * This cuts along one side after the other, as Sutherland and Hodgman do.
 */
export function clip(
  shape: readonly Place[],
  within: readonly Place[],
): readonly Place[] {
  const way = Math.sign(areaOf(within));
  if (way === 0) return [];
  return within.reduce<readonly Place[]>((left, a, index) => {
    const b = within[(index + 1) % within.length]!;
    const inside = left.map((place) => way * sideOf(a, b, place));
    return left.flatMap((place, at) => {
      const next = (at + 1) % left.length;
      const [here, there] = [inside[at]!, inside[next]!];
      const kept = here >= 0 ? [place] : [];
      return here >= 0 === there >= 0
        ? kept
        : [...kept, crossing(place, left[next]!, here, there)];
    });
  }, shape);
}
