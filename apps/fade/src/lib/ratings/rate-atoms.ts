import type { RatingChange } from "./ratings";
import { make, writable } from "effect/reactivity/Atom";
import { settleShownAtom, shownFilesAtom } from "../library/shown-atoms";
import { chosenFilesAtom } from "../photos/chosen-atoms";
import { selectedItemAtom } from "../photos/gallery-atoms";
import { NotRated } from "./ratings";
import { ratingAtom } from "./ratings-atoms";
import { changeRatingsAtom } from "./writing-atoms";

/** The photos that a rating goes to: those chosen, or the one on screen. */
const ratedItemsAtom = make((get) => {
  const chosen = get(chosenFilesAtom);
  const shown = get(selectedItemAtom);
  return chosen.length > 0 ? chosen : shown ? [shown] : [];
});

/** The rating of the photo on screen, or nothing without one. */
export const shownRatingAtom = make((get) => {
  const shown = get(selectedItemAtom);
  return shown ? get(ratingAtom(shown.key)) : NotRated;
});

/**
 * Rates the photos. One that the filter then leaves out gives way to the next,
 * so that a shoot can be gone through with one key for each photo.
 */
export const rateAtom = writable(
  () => null,
  (ctx, change: RatingChange) => {
    const before = ctx.get(shownFilesAtom);
    const items = ctx.get(ratedItemsAtom);
    ctx.set(
      changeRatingsAtom,
      new Map(items.map(({ key }) => [key, change] as const)),
    );
    ctx.set(settleShownAtom, before);
  },
);
