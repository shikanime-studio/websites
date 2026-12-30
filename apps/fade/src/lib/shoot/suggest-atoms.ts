import type { RatingChange, StarCount } from "../ratings/ratings";
import { make } from "effect/reactivity/Atom";
import { editedKeysAtom } from "../library/edited-atoms";
import { NotRated } from "../ratings/ratings";
import { ratingsAtom } from "../ratings/ratings-atoms";
import { sortedShootAtom } from "./findings-atoms";
import { isWorthEditing, starsFor } from "./suggest";

/** The stars that Fade would give, by the keys of the photos. */
export const suggestedStarsAtom = make(
  (get): ReadonlyMap<string, StarCount> => {
    const sorted = get(sortedShootAtom);
    const stars = new Map<string, StarCount>();
    if (!sorted) return stars;
    const suggested = starsFor(sorted.by);
    sorted.files.forEach(({ key }, index) => {
      const count = suggested[index];
      if (count !== undefined) stars.set(key, count);
    });
    return stars;
  },
);

/** The photos to edit first, by their keys. None before the first check. */
export const suggestedAtom = make((get): ReadonlySet<string> => {
  const sorted = get(sortedShootAtom);
  const stars = get(suggestedStarsAtom);
  const ratings = get(ratingsAtom);
  const edited = get(editedKeysAtom);
  return new Set(
    (sorted?.files ?? []).flatMap(({ key }) =>
      isWorthEditing({
        rating: ratings.get(key) ?? NotRated,
        suggested: stars.get(key),
        isEdited: edited.has(key),
      })
        ? [key]
        : [],
    ),
  );
});

/** Stars for the photos that have none and are not rejected. */
export const unratedStarsAtom = make(
  (get): ReadonlyMap<string, RatingChange> => {
    const ratings = get(ratingsAtom);
    return new Map(
      [...get(suggestedStarsAtom)].flatMap(([key, stars]) => {
        const rating = ratings.get(key) ?? NotRated;
        const isOpen = rating.stars === 0 && rating.flag !== "rejected";
        return isOpen ? [[key, { stars }] as const] : [];
      }),
    );
  },
);
