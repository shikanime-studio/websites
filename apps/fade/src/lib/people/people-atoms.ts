import type { FileItem } from "../photos/fs";
import { Effect } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { family, make, setIdleTTL } from "effect/reactivity/Atom";
import { getResult } from "effect/reactivity/AtomRegistry";
import { loadedPhotoAtom } from "../photos/loaded-photo-atom";
import { peopleFinderAtom } from "../plugins/plugin-atoms";
import { watched } from "../troubleshooting/watch";

/** Enough to see people in the back, and a small part of a large photo. */
const FindLongEdge = 2048;

/** For who comes back to a photo. The maps are small, and take long to make. */
const PeopleRest = "5 minutes";

/**
 * Who is in a photo, found once something asks. Nothing while no plugin looks
 * for people. Edits do not matter: it is found in the photo as it was taken.
 */
export const foundPeopleAtom = family((item: FileItem) =>
  make((get) => {
    const finder = get(peopleFinderAtom);
    if (!finder) return Effect.succeed(null);
    return Effect.gen(function* () {
      // Not again when the photo is closed and opened: it is still the same.
      const { photo } = yield* getResult(get.registry, loadedPhotoAtom(item));
      const { bitmap } = yield* photo.render({
        overlays: [],
        options: { longEdge: FindLongEdge, plugins: [] },
      });
      return yield* finder.find(bitmap);
    }).pipe(
      Effect.tapError((error) =>
        Effect.logError("Could not find the people in a photo:", error),
      ),
      watched,
    );
  }).pipe(setIdleTTL(PeopleRest)),
);

/** The same, once whoever draws the photo knows. */
export const knownPeopleAtom = family((item: FileItem) =>
  make((get) =>
    Effect.gen(function* () {
      const { photo } = yield* get.result(loadedPhotoAtom(item));
      const found = yield* get.result(foundPeopleAtom(item));
      yield* photo.setPeople(found);
      return found;
    }),
  ),
);

/** What a drawing with masks of people was drawn with, if they are known. */
export const drawnPeopleAtom = family((item: FileItem) =>
  make((get) => AsyncResult.getOrElse(get(knownPeopleAtom(item)), () => null)),
);
