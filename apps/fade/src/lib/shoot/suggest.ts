import type { Rating, StarCount } from "../ratings/ratings";
import type { Sorted } from "./shoot";

/** Stars for a shoot, and which photos to edit first. */

/** Of the best photos, so many get five stars, and so many at least four. */
const Five = 0.1;
const Four = 0.4;
/** From here on a photo is worth an edit. */
export const EditedFrom = 4;

/**
 * How many stars each photo of a shoot would get, or nothing for one that was
 * not checked. A spoiled one gets one, one that another of its set is better
 * than two, and the best share the rest by how good they are in this shoot.
 */
export function starsFor(sorted: Sorted): ReadonlyArray<StarCount | undefined> {
  const { best, blurry, closed, quality } = sorted;
  const spoiled = new Set([...blurry, ...closed]);
  const ranked = [...best].sort((a, b) => quality[b]! - quality[a]! || a - b);
  const stars = new Map<number, StarCount>(
    ranked.map((index, rank) => {
      if (rank < Math.ceil(ranked.length * Five)) return [index, 5];
      return [index, rank < Math.ceil(ranked.length * Four) ? 4 : 3];
    }),
  );
  return quality.map((value, index) => {
    if (value === undefined) return undefined;
    return stars.get(index) ?? (spoiled.has(index) ? 1 : 2);
  });
}

/**
 * Whether to edit a photo. What someone thinks of it counts for more than what
 * was measured, and one that is edited is done.
 */
export function isWorthEditing({
  rating: { stars, flag },
  suggested,
  isEdited,
}: {
  readonly rating: Rating;
  readonly suggested: StarCount | undefined;
  readonly isEdited: boolean;
}): boolean {
  if (isEdited || flag === "rejected") return false;
  if (flag === "picked") return true;
  return (stars || (suggested ?? 0)) >= EditedFrom;
}
