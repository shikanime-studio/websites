import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Place } from "../projects/place";
import type { Project } from "../projects/projects";
import type { Arrival } from "./camera";
import { Effect, Option, Ref, Stream } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";
import { getResult, toStream } from "effect/reactivity/AtomRegistry";
import { galleryViewAtom } from "../photos/gallery-atoms";
import {
  addTo,
  copiesOf,
  openedProjectAtom,
  refreshOpened,
} from "../projects/project-atoms";
import { chosenAtom, openPlaceAtom, selectedNameAtom } from "../ui-atoms";

/** A photo that was just taken goes in the project that is open, and on screen. */

/** Files that came by themselves, until they have the edits of the one before. */
export interface Arrived {
  /** What they are in. Another one may be open by then. */
  readonly place: Place | null;
  readonly names: readonly string[];
  /** The photo that came before them, or that was on screen at first. */
  readonly after: string | null;
}
export const arrivedAtom = keepAlive(make<readonly Arrived[]>([]));

const isProject = (project: Project | null) => project !== null;

/** Waits for a project, when none is open. */
const openedOne = (registry: AtomRegistry) =>
  toStream(registry, openedProjectAtom).pipe(
    Stream.filter(isProject),
    Stream.runHead,
    Effect.flatMap(
      Option.match({ onNone: () => Effect.never, onSome: Effect.succeed }),
    ),
  );

/** Keeps a copy of the photo in this browser. */
export const copyOf = ({ name, bytes }: Arrival) =>
  copiesOf([new File([bytes], name)]);

/** Puts that copy in the open project, and says what its files are called there. */
export const addCopy = Effect.fnUntraced(function* (
  additions: Effect.Success<ReturnType<typeof copyOf>>,
  registry: AtomRegistry,
) {
  const { id } = yield* openedOne(registry);
  const project = yield* addTo(id, additions, registry);
  yield* refreshOpened(project, registry);
  const copies = new Set(
    additions.flatMap(({ files }) => files.map(({ file }) => file)),
  );
  return project.photos
    .filter(({ file }) => copies.has(file))
    .map(({ name }) => name);
});

/**
 * Whether the next photo may take the screen. Whoever went to another one, or
 * chose several, is at work there.
 */
export const isFollowing = (last: string | null, registry: AtomRegistry) =>
  registry.get(chosenAtom).size === 0 &&
  (last === null || registry.get(selectedNameAtom) === last);

/** What a photo is called on screen, unless the filter hides it. */
const shownName = Effect.fnUntraced(function* (
  name: string,
  registry: AtomRegistry,
) {
  const { files } = yield* getResult(registry, galleryViewAtom, {
    suspendOnWaiting: true,
  });
  // A JPEG and the RAW of the same shot are one photo.
  const shown = files.find((file) =>
    [file, ...file.sidecars].some((one) => one.name === name),
  );
  return shown?.name ?? null;
});

/**
 * Waits until photos are in, and shows the newest to who looks at the one that
 * came before.
 */
export const arrive = Effect.fnUntraced(function* <E, R>(
  adding: Effect.Effect<readonly string[], E, R>,
  last: Ref.Ref<string | null>,
  registry: AtomRegistry,
) {
  const before = yield* Ref.get(last);
  const follows = isFollowing(before, registry);
  const after = before ?? registry.get(selectedNameAtom);
  const names = yield* adding;
  const newest = names.at(-1);
  if (newest === undefined) return;
  const shown = yield* Effect.orElseSucceed(
    shownName(newest, registry),
    () => null,
  );
  if (shown !== null && follows) registry.set(selectedNameAtom, shown);
  yield* Ref.set(last, shown ?? newest);
  const place = registry.get(openPlaceAtom);
  registry.update(arrivedAtom, (all) => [...all, { place, names, after }]);
});
