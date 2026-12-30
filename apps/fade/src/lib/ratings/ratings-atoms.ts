import type { RatingChange, RatingChanges, Ratings } from "./ratings";
import { Effect } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { family, keepAlive, make, writable } from "effect/reactivity/Atom";
import { mergeChanges, NotRated, withChanges } from "./ratings";
import { loadRatings, saveRating } from "./ratings-store";

const none: Ratings = new Map();

const loadedAtom = keepAlive(
  make(
    loadRatings.pipe(
      Effect.tapError((error) =>
        Effect.logWarning("Could not read the ratings:", error),
      ),
      Effect.orElseSucceed(() => none),
    ),
  ),
);

/** What was rated on this page, also before the others were read. */
const changedAtom = keepAlive(make<RatingChanges>(new Map()));

/** The ratings of all photos, by the keys of those. */
export const ratingsAtom = make((get) =>
  withChanges(
    getOrElse(get(loadedAtom), () => none),
    get(changedAtom),
  ),
);

export const ratingAtom = family((key: string) =>
  make((get) => get(ratingsAtom).get(key) ?? NotRated),
);

const save = (changes: RatingChanges) =>
  Effect.forEach(
    changes,
    ([key, change]: readonly [string, RatingChange]) => saveRating(key, change),
    { concurrency: 16, discard: true },
  ).pipe(
    Effect.catch((error) =>
      Effect.logWarning("Ratings last until the page closes:", error),
    ),
  );

/** Changes the ratings of photos by their keys, at once and for good. */
export const changeRatingsAtom = writable(
  () => null,
  (ctx, changes: RatingChanges) => {
    ctx.set(changedAtom, mergeChanges(ctx.get(changedAtom), changes));
    Effect.runFork(save(changes));
  },
);
