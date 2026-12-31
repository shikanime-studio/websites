import type { FileItem } from "../photos/fs";
import type { Place } from "../projects/place";
import type { Found } from "./found";
import type { Ratings } from "./ratings";
import { Effect } from "effect";
import { getOrElse, map } from "effect/reactivity/AsyncResult";
import { make } from "effect/reactivity/Atom";
import { isPhoto } from "../photos/fs";
import { galleryFilesAtom } from "../photos/gallery-files-atom";
import { isProjectPlace } from "../projects/project-place";
import { openPlaceAtom } from "../ui-atoms";
import { findNoted } from "./found";
import { withChanges } from "./ratings";

const noRatings: Ratings = new Map();
const noTimes: Found["times"] = new Map();

/** Not of one that is far away, which would have to be downloaded. */
const isNear = (place: Place | null, { id }: FileItem): boolean => {
  const vfs = isProjectPlace(place) ? place.originOf(id)?.vfs : place?.vfs;
  return vfs?.abilities.isOffline ?? false;
};

/** All at once, so that photos in the order of their stars move only one time. */
export const findingAtom = make((get) => {
  const place = get(openPlaceAtom);
  const photos = get(galleryFilesAtom).filter(
    (photo) => isPhoto(photo) && isNear(place, photo),
  );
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
