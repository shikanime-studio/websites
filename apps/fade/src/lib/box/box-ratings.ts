import type { Rating, RatingChange } from "../ratings/ratings";
import { Effect, Option, Schema } from "effect";
import { makeDatabase } from "../database";
import { RatingSchema } from "../ratings/ratings";

/**
 * Stars and flags have no history, as edits do. To tell who changed them, this
 * device keeps what it and the box last agreed on.
 */

/** Where both sides changed one, that of the box counts. */
export const mergeRating = (
  agreed: Rating,
  mine: Rating,
  theirs: Rating,
): Rating => ({
  stars: theirs.stars === agreed.stars ? mine.stars : theirs.stars,
  flag: theirs.flag === agreed.flag ? mine.flag : theirs.flag,
});

export const isSameRating = (one: Rating, other: Rating): boolean =>
  one.stars === other.stars && one.flag === other.flag;

/** What to change to get from one to the other. */
export const ratingChange = (before: Rating, after: Rating): RatingChange => ({
  ...(before.stars !== after.stars && { stars: after.stars }),
  ...(before.flag !== after.flag && { flag: after.flag }),
});

/** By the ids of photos. */
export type AgreedRatings = ReadonlyMap<string, Rating>;

const { ask } = makeDatabase("fade-box", ["ratings"]);
const isKept = typeof indexedDB !== "undefined";
const decode = Schema.decodeUnknownOption(
  Schema.ReadonlyMap(Schema.String, RatingSchema),
);

export const loadAgreed = Effect.fnUntraced(function* (project: string) {
  if (!isKept) return new Map() satisfies AgreedRatings;
  const kept = yield* ask("ratings", "readonly", (store) => store.get(project));
  return Option.getOrElse(decode(kept), (): AgreedRatings => new Map());
});

export const saveAgreed = (project: string, agreed: AgreedRatings) =>
  isKept
    ? ask("ratings", "readwrite", (store) => store.put(agreed, project))
    : Effect.void;

export const forgetAgreed = (project: string) =>
  isKept
    ? ask("ratings", "readwrite", (store) => store.delete(project))
    : Effect.void;
