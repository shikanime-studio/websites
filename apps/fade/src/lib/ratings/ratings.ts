import { Schema } from "effect";

/** What someone thinks of a photo: how many stars, and whether to keep it. */

export const MostStars = 5;
/** None is for a photo that was not rated. */
export const StarCounts = [0, 1, 2, 3, 4, 5] as const;
export type StarCount = (typeof StarCounts)[number];

/** Picked to go on with, or rejected. Neither deletes anything. */
export const Flags = ["picked", "unmarked", "rejected"] as const;
export type Flag = (typeof Flags)[number];

export const RatingSchema = Schema.Struct({
  stars: Schema.Literals(StarCounts),
  flag: Schema.Literals(Flags),
});
export type Rating = typeof RatingSchema.Type;

export const NotRated: Rating = { stars: 0, flag: "unmarked" };

/** What changes of a rating. The rest stays as it is. */
export type RatingChange = Partial<Rating>;

export type Ratings = ReadonlyMap<string, Rating>;
export type RatingChanges = ReadonlyMap<string, RatingChange>;

/** Ratings with later changes to some of them, which can be new. */
export function withChanges(ratings: Ratings, changes: RatingChanges): Ratings {
  if (changes.size === 0) return ratings;
  const all = new Map(ratings);
  for (const [key, change] of changes) {
    all.set(key, { ...(all.get(key) ?? NotRated), ...change });
  }
  return all;
}

/** Changes one after the other, as one. */
export function mergeChanges(
  before: RatingChanges,
  after: RatingChanges,
): RatingChanges {
  const all = new Map(before);
  for (const [key, change] of after) {
    all.set(key, { ...all.get(key), ...change });
  }
  return all;
}

/** Fewer stars than there are take one press of the last, as does none. */
export const starsAfterPress = (now: StarCount, pressed: StarCount) =>
  now === pressed ? 0 : pressed;

export const flagAfterPress = (now: Flag, pressed: Flag): Flag =>
  now === pressed ? "unmarked" : pressed;
