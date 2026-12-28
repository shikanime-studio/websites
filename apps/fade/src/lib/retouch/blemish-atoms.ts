import type { FnContext } from "effect/reactivity/Atom";
import { findBlemishes } from "@shikanime-studio/people";
import { Effect } from "effect";
import { fn, keepAlive, make } from "effect/reactivity/Atom";
import { getResult } from "effect/reactivity/AtomRegistry";
import { editActionAtom } from "../edits/edits-atoms";
import { foundPeopleAtom } from "../people/people-atoms";
import { selectedItemAtom } from "../photos/gallery-atoms";
import { loadedPhotoAtom } from "../photos/loaded-photo-atom";
import { pictureOf } from "./picture";
import { colorsOf, spotsFor } from "./retouch";
import { spotsAtom } from "./retouch-atoms";

/** Enough to see a small spot on a face that fills a tenth of the photo. */
const LookLongEdge = 3072;

/** From 0, only what stands out, to 1. */
export const sensitivityAtom = keepAlive(make(0.5));

/**
 * Covers the blemishes of everyone in the selected photo, as one change. It
 * answers with how many there were, and for which photo.
 */
export const coverBlemishesAtom = fn(
  Effect.fnUntraced(function* (sensitivity: number, get: FnContext) {
    const item = get(selectedItemAtom);
    if (!item) return null;
    const people = yield* getResult(get.registry, foundPeopleAtom(item));
    if (!people) return null;
    const { photo } = yield* getResult(get.registry, loadedPhotoAtom(item));
    const { bitmap } = yield* photo.render({
      overlays: [],
      options: { longEdge: LookLongEdge, plugins: [] },
    });
    const picture = pictureOf(bitmap);
    bitmap.close();
    // Someone can have gone on to another photo, whose spots these are not.
    if (get(selectedItemAtom) !== item) return null;
    const spots = get(spotsAtom);
    const found = spotsFor(
      findBlemishes(picture, people, sensitivity),
      ...([spots, photo, colorsOf(picture)] as const),
    );
    if (found.length > 0) {
      get.set(editActionAtom, { _tag: "heal", spots: [...spots, ...found] });
    }
    return { item: item.key, count: found.length };
  }),
);
