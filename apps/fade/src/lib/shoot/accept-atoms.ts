import type { Place } from "../projects/place";
import type { RatingChange } from "../ratings/ratings";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { settleShownAtom, shownFilesAtom } from "../library/shown-atoms";
import { chooseFilesAtom } from "../photos/chosen-atoms";
import { ratingsAtom } from "../ratings/ratings-atoms";
import { changeRatingsAtom } from "../ratings/writing-atoms";
import { openPlaceAtom } from "../ui-atoms";
import { sortedShootAtom } from "./findings-atoms";
import { suggestedAtom, unratedStarsAtom } from "./suggest-atoms";

/** Doing what Fade suggests, and taking that back. */

/** Chooses the photos to edit first. */
export const chooseSuggestedAtom = writable(
  () => null,
  (ctx, _: void) => {
    const suggested = ctx.get(suggestedAtom);
    const files = ctx.get(sortedShootAtom)?.files ?? [];
    ctx.set(
      chooseFilesAtom,
      files.filter(({ key }) => suggested.has(key)),
    );
  },
);

type Stars = ReadonlyMap<string, RatingChange>;

const givenInAtom = keepAlive(
  make<{ readonly vfs: Place["vfs"]; readonly stars: Stars } | null>(null),
);

/** The stars that Fade gave here and that nobody changed since. */
export const givenStarsAtom = make((get): Stars | null => {
  const given = get(givenInAtom);
  if (!given || given.vfs !== get(openPlaceAtom)?.vfs) return null;
  const ratings = get(ratingsAtom);
  const left = [...given.stars].filter(
    ([key, { stars }]) => ratings.get(key)?.stars === stars,
  );
  return left.length > 0 ? new Map(left) : null;
});

/** Gives the photos that have no stars the ones that Fade suggests. */
export const acceptStarsAtom = writable(
  () => null,
  (ctx, _: void) => {
    const vfs = ctx.get(openPlaceAtom)?.vfs;
    if (!vfs) return;
    const before = ctx.get(shownFilesAtom);
    const stars = ctx.get(unratedStarsAtom);
    ctx.set(changeRatingsAtom, stars);
    ctx.set(givenInAtom, { vfs, stars });
    ctx.set(settleShownAtom, before);
  },
);

export const takeBackStarsAtom = writable(
  () => null,
  (ctx, _: void) => {
    const given = ctx.get(givenStarsAtom);
    if (!given) return;
    const before = ctx.get(shownFilesAtom);
    ctx.set(
      changeRatingsAtom,
      new Map(Array.from(given.keys(), (key) => [key, { stars: 0 }] as const)),
    );
    ctx.set(givenInAtom, null);
    ctx.set(settleShownAtom, before);
  },
);
