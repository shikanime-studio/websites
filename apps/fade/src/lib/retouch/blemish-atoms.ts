import type { Blemish } from "@shikanime-studio/people";
import type { FnContext } from "effect/reactivity/Atom";
import { Effect } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";
import { getResult } from "effect/reactivity/AtomRegistry";
import { editActionAtom } from "../edits/edits-atoms";
import { foundPeopleAtom } from "../people/people-atoms";
import { selectedItemAtom } from "../photos/gallery-atoms";
import { loadedPhotoAtom } from "../photos/loaded-photo-atom";
import { SpotFinder } from "./spot-finder";
import { spotFinderRuntime } from "./spot-finder-atoms";
import { spotsAtom } from "./spots-atom";

/** Enough to see a small spot on a face that fills a tenth of the photo. */
const LookLongEdge = 3072;

/** From 0, only what stands out, to 1. */
export const sensitivityAtom = keepAlive(make(0.5));

/**
 * Covers what is found on the skin of everyone in the selected photo, or on
 * their clothes, as one change. It answers with how many there were, on what,
 * and for which photo.
 */
export const coverBlemishesAtom = spotFinderRuntime.fn(
  Effect.fnUntraced(function* (on: Blemish.On, get: FnContext) {
    const item = get(selectedItemAtom);
    if (!item) return null;
    const people = yield* getResult(get.registry, foundPeopleAtom(item));
    if (!people) return null;
    const { photo } = yield* getResult(get.registry, loadedPhotoAtom(item));
    const { bitmap } = yield* photo.render({
      overlays: [],
      options: { longEdge: LookLongEdge, plugins: [] },
    });
    const { width, height } = photo;
    const finder = yield* SpotFinder;
    const found = yield* finder.blemishes(bitmap, {
      ...{ people, on, photo: { width, height } },
      ...{ sensitivity: get(sensitivityAtom), spots: get(spotsAtom) },
    });
    // Someone can have gone on to another photo, whose spots these are not.
    if (get(selectedItemAtom) !== item) return null;
    if (found.length > 0) {
      const spots = [...get(spotsAtom), ...found];
      get.set(editActionAtom, { _tag: "heal", spots });
    }
    return { item: item.key, on, count: found.length };
  }),
);
