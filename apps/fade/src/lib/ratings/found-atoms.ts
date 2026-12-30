import type { Found } from "./found";
import type { Ratings } from "./ratings";
import { Effect } from "effect";
import { getOrElse, map } from "effect/reactivity/AsyncResult";
import { make } from "effect/reactivity/Atom";
import { isPhoto } from "../photos/fs";
import { galleryFilesAtom } from "../photos/gallery-files-atom";
import { openPlaceAtom } from "../ui-atoms";
import { findNoted } from "./found";
import { withChanges } from "./ratings";

const noRatings: Ratings = new Map();
const noTimes: Found["times"] = new Map();

/**
 * All at once, so that photos in the order of their stars move only one time.
 * Not in a place that is far away, where it would download each photo.
 */
const findingAtom = make((get) => {
  const isNear = get(openPlaceAtom)?.vfs.abilities.isOffline ?? false;
  const photos = isNear ? get(galleryFilesAtom).filter(isPhoto) : [];
  return Effect.map(findNoted(photos), ({ ratings, times }) => ({
    ratings: withChanges(noRatings, ratings),
    times,
  }));
});

/** What the files of the open place say, by the keys of the photos. */
export const foundRatingsAtom = make((get): Ratings =>
  getOrElse(
    map(get(findingAtom), ({ ratings }) => ratings),
    () => noRatings,
  ),
);

/** When photos were taken, for those that say it. */
export const foundTimesAtom = make((get) =>
  getOrElse(
    map(get(findingAtom), ({ times }) => times),
    () => noTimes,
  ),
);
