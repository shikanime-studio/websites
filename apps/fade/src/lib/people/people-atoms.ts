import type { Graph } from "@shikanime-studio/images";
import type { FoundPeople } from "@shikanime-studio/images/people";
import type { Atom, Type } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { FileItem } from "../photos/fs";
import { Effect } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { family, make, setIdleTTL } from "effect/reactivity/Atom";
import { getResult } from "effect/reactivity/AtomRegistry";
import { loadedPhotoAtom } from "../photos/loaded-photo-atom";
import { peopleFinderAtom } from "../plugins/plugin-atoms";
import { watched } from "../troubleshooting/watch";
import { usesBodies, usesPeople } from "./people";

/** Enough to see people in the back, and a small part of a large photo. */
const FindLongEdge = 2048;

/** For who comes back to a photo. The maps are small, and take long to make. */
const PeopleRest = "5 minutes";

type Finder = NonNullable<Type<typeof peopleFinderAtom>>;

/** The photo as it was taken, as large as it takes to find people in it. */
const pictureOf = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
) {
  // Not again when the photo is closed and opened: it is still the same.
  const { photo } = yield* getResult(registry, loadedPhotoAtom(item));
  const { bitmap } = yield* photo.render({
    overlays: [],
    options: { longEdge: FindLongEdge, plugins: [] },
  });
  return bitmap;
});

/**
 * Who is in a photo, found once something asks. Nothing while no plugin looks
 * for people. Edits do not matter: it is found in the photo as it was taken.
 */
export const foundPeopleAtom = family((item: FileItem) =>
  make((get) => {
    const finder = get(peopleFinderAtom);
    if (!finder) return Effect.succeed(null);
    return pictureOf(get.registry, item).pipe(
      Effect.flatMap(finder.find),
      Effect.tapError((error) =>
        Effect.logError("Could not find the people in a photo:", error),
      ),
      watched,
    );
  }).pipe(setIdleTTL(PeopleRest)),
);

const bodiesOf = (
  finder: Finder,
  people: FoundPeople,
  registry: AtomRegistry,
  item: FileItem,
) =>
  pictureOf(registry, item).pipe(
    Effect.flatMap((picture) => finder.findBodies(picture, people)),
    Effect.map((bodies): FoundPeople => ({ ...people, bodies })),
    Effect.tapError((error) =>
      Effect.logError("Could not find the bodies in a photo:", error),
    ),
    watched,
  );

/** The same with their bodies, for which one more model is downloaded. */
export const foundBodiesAtom = family((item: FileItem) =>
  make((get) => {
    const finder = get(peopleFinderAtom);
    if (!finder) return Effect.succeed(null);
    return Effect.gen(function* () {
      const people = yield* get.result(foundPeopleAtom(item));
      if (!people || people.count === 0) return people;
      return yield* bodiesOf(finder, people, get.registry, item);
    });
  }).pipe(setIdleTTL(PeopleRest)),
);

/** Who is in a photo, once whoever draws it knows. */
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

/** The same with their bodies. Masks can be drawn before those are found. */
export const knownBodiesAtom = family((item: FileItem) =>
  make((get) =>
    Effect.gen(function* () {
      const { photo } = yield* get.result(loadedPhotoAtom(item));
      // First, or those without bodies would replace the ones with them.
      yield* get.result(knownPeopleAtom(item));
      const found = yield* get.result(foundBodiesAtom(item));
      yield* photo.setPeople(found);
      return found;
    }),
  ),
);

/** What has to be known before a photo can be drawn with these edits, if any. */
export const neededPeopleAtom = (item: FileItem, overlays: Graph) =>
  usesBodies(overlays)
    ? knownBodiesAtom(item)
    : usesPeople(overlays)
      ? knownPeopleAtom(item)
      : null;

/** Who a drawing with these edits was drawn with, as far as they are known. */
export function readDrawnPeople(
  read: <A>(atom: Atom<A>) => A,
  item: FileItem,
  overlays: Graph,
): FoundPeople | null {
  const knownIn = (atom: ReturnType<typeof knownPeopleAtom>) =>
    AsyncResult.getOrElse(read(atom), () => null);
  if (!usesPeople(overlays)) return null;
  const people = knownIn(knownPeopleAtom(item));
  return usesBodies(overlays)
    ? (knownIn(knownBodiesAtom(item)) ?? people)
    : people;
}
