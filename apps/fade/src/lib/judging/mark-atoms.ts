import type { Flag, RatingChange } from "../ratings/ratings";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { settleShownAtom, shownFilesAtom } from "../library/shown-atoms";
import { galleryActionAtom, selectedItemAtom } from "../photos/gallery-atoms";
import { ratingAtom } from "../ratings/ratings-atoms";
import { changeRatingsAtom } from "../ratings/writing-atoms";
import { openPlaceAtom, selectedNameAtom } from "../ui-atoms";

/** Marking one photo after the other, each with a way back. */

interface Marked {
  readonly vfs: unknown;
  readonly key: string;
  readonly name: string;
  readonly before: Flag;
}
const markedAtom = keepAlive(make<readonly Marked[]>([]));

const flagged = (key: string, flag: Flag) => new Map([[key, { flag }]]);

/** Marks the photo on screen, and goes to the next. */
const markOneAtom = writable(
  () => null,
  (ctx, flag: Flag) => {
    const item = ctx.get(selectedItemAtom);
    if (!item) return;
    const { key, name } = item;
    const files = ctx.get(shownFilesAtom);
    ctx.set(markedAtom, [
      ...ctx.get(markedAtom),
      {
        ...{ vfs: ctx.get(openPlaceAtom)?.vfs, key, name },
        before: ctx.get(ratingAtom(key)).flag,
      },
    ]);
    ctx.set(changeRatingsAtom, flagged(key, flag));
    ctx.set(settleShownAtom, files);
    // Where the filter now leaves it out, the next one is there already.
    if (ctx.get(shownFilesAtom).some((file) => file.key === key))
      ctx.set(galleryActionAtom, { _tag: "next" });
  },
);

/** Rates the photo on screen alone, also while others are ticked. */
export const rateOneAtom = writable(
  () => null,
  (ctx, change: RatingChange) => {
    const item = ctx.get(selectedItemAtom);
    if (!item) return;
    if (change.flag === "picked" || change.flag === "rejected") {
      ctx.set(markOneAtom, change.flag);
      return;
    }
    const before = ctx.get(shownFilesAtom);
    ctx.set(changeRatingsAtom, new Map([[item.key, change]]));
    ctx.set(settleShownAtom, before);
  },
);

/** How many marks can be taken back, and takes back the last. */
export const unmarkOneAtom = writable(
  (get) => {
    const vfs = get(openPlaceAtom)?.vfs;
    return get(markedAtom).filter((one) => one.vfs === vfs).length;
  },
  (ctx, _: void) => {
    const vfs = ctx.get(openPlaceAtom)?.vfs;
    const last = ctx
      .get(markedAtom)
      .filter((one) => one.vfs === vfs)
      .at(-1);
    if (!last) return;
    ctx.set(
      markedAtom,
      ctx.get(markedAtom).filter((one) => one !== last),
    );
    ctx.set(changeRatingsAtom, flagged(last.key, last.before));
    ctx.set(selectedNameAtom, last.name);
  },
);
