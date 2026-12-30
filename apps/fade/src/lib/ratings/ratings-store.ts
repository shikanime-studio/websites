import type { Rating, RatingChange, Ratings } from "./ratings";
import { Effect, Option, Schema } from "effect";
import { makeDatabase } from "../database";
import { NotRated, RatingSchema } from "./ratings";

/** Keeps ratings on the device, by what the edits of a photo are kept under. */

const { ask, change } = makeDatabase("fade-ratings", ["ratings"]);

const isKept = typeof indexedDB !== "undefined";

const KeptSchema = Schema.Struct({
  key: Schema.String,
  ...RatingSchema.fields,
});
const decode = Schema.decodeUnknownOption(KeptSchema);

/** What of a list can be read. Another Fade may have written the rest. */
export const readRatings = (kept: unknown): Ratings => {
  const ratings = new Map<string, Rating>();
  if (!Array.isArray(kept)) return ratings;
  for (const one of kept) {
    const read = decode(one);
    if (Option.isNone(read)) continue;
    const { key, stars, flag } = read.value;
    ratings.set(key, { stars, flag });
  }
  return ratings;
};

/** All at once: few photos are rated, and asking for each takes long. */
export const loadRatings = isKept
  ? ask("ratings", "readonly", (store) => store.getAll()).pipe(
      Effect.map(readRatings),
    )
  : Effect.succeed<Ratings>(new Map());

/** Changes what is kept now, which another tab may have changed as well. */
export const saveRating = (key: string, changed: RatingChange) =>
  isKept
    ? Effect.asVoid(
        change("ratings", key, (before) => {
          const { stars, flag } = Option.getOrElse(
            decode(before),
            () => NotRated,
          );
          return { key, stars, flag, ...changed };
        }),
      )
    : Effect.void;
