import type { Graph } from "@shikanime-studio/images";
import type { FoundPeople } from "@shikanime-studio/images/people";
import type { PeopleError } from "@shikanime-studio/people";
import type { Atom, Type } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { FileItem } from "../photos/fs";
import { Effect } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { family, make, setIdleTTL } from "effect/reactivity/Atom";
import { getResult } from "effect/reactivity/AtomRegistry";
import { PAGE_POLICY } from "../config";
import { loadedPhotoAtom } from "../photos/loaded-photo-atom";
import { peopleFinderAtom } from "../plugins/plugin-atoms";
import { watched } from "../troubleshooting/watch";
import {
  usesBodies,
  usesHands,
  usesPeople,
  withHands,
  withKnown,
} from "./people";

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
    options: { longEdge: PAGE_POLICY.edge.people, plugins: [] },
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
  }).pipe(setIdleTTL(PAGE_POLICY.kept.people)),
);

/** What is only looked for once something needs it, each with one more model. */
export type PeopleExtra = "bodies" | "hands";

/** How each of them is found, and what is said if it can't be. */
const Extras: Readonly<
  Record<
    PeopleExtra,
    (
      finder: Finder,
      people: FoundPeople,
      picture: ImageBitmap,
    ) => Effect.Effect<FoundPeople, PeopleError.PeopleError>
  >
> = {
  bodies: (finder, people, picture) =>
    finder.findBodies(picture, people).pipe(
      Effect.map((bodies) => ({ ...people, bodies })),
      Effect.tapError((error) =>
        Effect.logError("Could not find the bodies in a photo:", error),
      ),
    ),
  hands: (finder, people, picture) =>
    finder.findHands(picture, people).pipe(
      Effect.map((hands) => withHands(people, hands)),
      Effect.tapError((error) =>
        Effect.logError("Could not find the hands in a photo:", error),
      ),
    ),
};

const foundWith = (extra: PeopleExtra) =>
  family((item: FileItem) =>
    make((get) => {
      const finder = get(peopleFinderAtom);
      if (!finder) return Effect.succeed(null);
      return Effect.gen(function* () {
        const people = yield* get.result(foundPeopleAtom(item));
        if (!people || people.count === 0) return people;
        const picture = yield* pictureOf(get.registry, item);
        return yield* Extras[extra](finder, people, picture);
      }).pipe(watched);
    }).pipe(setIdleTTL(PAGE_POLICY.kept.people)),
  );

/** The same with their bodies, for which one more model is downloaded. */
export const foundBodiesAtom = foundWith("bodies");

/** The same with the outlines of their hands, which takes another one. */
export const foundHandsAtom = foundWith("hands");

/** All that whoever draws a photo was told of the people in it. */
const toldAtom = family((_: FileItem) =>
  make<FoundPeople | null>(null).pipe(setIdleTTL(PAGE_POLICY.kept.people)),
);

/** Tells it what was found, and again what it knew of the same people. */
const tell = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
  found: FoundPeople | null,
) {
  const { photo } = yield* getResult(registry, loadedPhotoAtom(item));
  const known = withKnown(registry.get(toldAtom(item)), found);
  registry.set(toldAtom(item), known);
  yield* photo.setPeople(known);
  return known;
});

/** Who is in a photo, once whoever draws it knows. */
export const knownPeopleAtom = family((item: FileItem) =>
  make((get) =>
    Effect.gen(function* () {
      yield* get.result(loadedPhotoAtom(item));
      const found = yield* get.result(foundPeopleAtom(item));
      return yield* tell(get.registry, item, found);
    }),
  ),
);

const knownWith = (found: typeof foundPeopleAtom) =>
  family((item: FileItem) =>
    make((get) =>
      Effect.gen(function* () {
        // First: masks can be drawn before any more of them is found.
        yield* get.result(knownPeopleAtom(item));
        const more = yield* get.result(found(item));
        return yield* tell(get.registry, item, more);
      }),
    ),
  );

/** The same with their bodies. */
export const knownBodiesAtom = knownWith(foundBodiesAtom);

/** The same with their hands. */
export const knownHandsAtom = knownWith(foundHandsAtom);

/** The same with both. */
const knownAllAtom = family((item: FileItem) =>
  make((get) =>
    Effect.gen(function* () {
      const bodies = yield* get.result(knownBodiesAtom(item));
      const hands = yield* get.result(knownHandsAtom(item));
      return withKnown(bodies, hands);
    }),
  ),
);

/** What has to be known before a photo can be drawn with these edits, if any. */
export function neededPeopleAtom(item: FileItem, overlays: Graph) {
  if (!usesPeople(overlays)) return null;
  const hasBodies = usesBodies(overlays);
  if (usesHands(overlays)) {
    return hasBodies ? knownAllAtom(item) : knownHandsAtom(item);
  }
  return hasBodies ? knownBodiesAtom(item) : knownPeopleAtom(item);
}

/** Who a drawing with these edits was drawn with, as far as they are known. */
export function readDrawnPeople(
  read: <A>(atom: Atom<A>) => A,
  item: FileItem,
  overlays: Graph,
): FoundPeople | null {
  const needed = neededPeopleAtom(item, overlays);
  if (!needed) return null;
  const knownIn = (atom: ReturnType<typeof knownPeopleAtom>) =>
    AsyncResult.getOrElse(read(atom), () => null);
  return knownIn(needed) ?? knownIn(knownPeopleAtom(item));
}
