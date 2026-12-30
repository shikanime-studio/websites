import type { RatingChanges, Ratings } from "./ratings";
import type { KeptRatings } from "./ratings-store";
import { Effect } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { family, keepAlive, make, writable } from "effect/reactivity/Atom";
import { foundRatingsAtom } from "./found-atoms";
import { mergeChanges, NotRated, withChanges } from "./ratings";
import { loadRatings } from "./ratings-store";

const none: KeptRatings = { ratings: new Map(), waiting: new Set() };

/** What was rated in Fade before, and is not in the files yet. */
export const keptRatingsAtom = keepAlive(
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

/**
 * The ratings of all photos, by the keys of those: what their files say, and
 * over it what was rated in Fade.
 */
export const ratingsAtom = make((get): Ratings => {
  const kept = getOrElse(get(keptRatingsAtom), () => none);
  const rated = withChanges(get(foundRatingsAtom), kept.ratings);
  return withChanges(rated, get(changedAtom));
});

export const ratingAtom = family((key: string) =>
  make((get) => get(ratingsAtom).get(key) ?? NotRated),
);

/** Changes the ratings on this page, by the keys of the photos. */
export const noteChangesAtom = writable(
  () => null,
  (ctx, changes: RatingChanges) =>
    ctx.set(changedAtom, mergeChanges(ctx.get(changedAtom), changes)),
);
