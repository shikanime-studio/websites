import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { FileItem } from "../photos/fs";
import type { NotWritten } from "../photos/sidecar";
import type { ProjectPlace } from "../projects/project-place";
import type { RatingChange, RatingChanges } from "./ratings";
import type { DrawSmall, WriteFailure } from "./write-files";
import { PhotoEngine } from "@shikanime-studio/images/worker";
import { Effect, Option } from "effect";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { galleryFilesAtom } from "../photos/gallery-files-atom";
import { fileAtom } from "../photos/photo-atoms";
import { engineRuntime } from "../photos/photo-engine";
import { inTurn } from "../photos/sidecar";
import { smallPicture } from "../photos/small-picture";
import { allowedAtom, askToWrite, mayWrite } from "../photos/write-access";
import { isProjectPlace } from "../projects/project-place";
import { openPlaceAtom } from "../ui-atoms";
import { keptRatingsAtom, noteChangesAtom, ratingAtom } from "./ratings-atoms";
import {
  dropRating,
  keepInFade,
  loadRating,
  saveRating,
} from "./ratings-store";
import { hasFileFor, writeRating } from "./write-files";

/** Rates photos, and sees to it that the ratings get into their files. */

/** A photo whose rating is not in its file yet. */
interface Waiting {
  readonly place: ProjectPlace;
  readonly item: FileItem;
  /** Until someone lets the browser write in its folder. */
  readonly isBlocked: boolean;
}
type AllWaiting = ReadonlyMap<string, Waiting>;

const waitingAtom = keepAlive(make<AllWaiting>(new Map()));

export const notWrittenAtom = keepAlive(
  make<ReadonlyMap<string, NotWritten<WriteFailure>>>(new Map()),
);

/** The photos of the open project that wait for a permission, by their keys. */
export const blockedRatingsAtom = make((get): ReadonlyMap<string, Waiting> => {
  const vfs = get(openPlaceAtom)?.vfs;
  return new Map(
    [...get(waitingAtom)].filter(
      ([, { place, isBlocked }]) => isBlocked && place.vfs === vfs,
    ),
  );
});

const changeMap = <A>(
  before: ReadonlyMap<string, A>,
  key: string,
  value: A | null,
): ReadonlyMap<string, A> => {
  const after = new Map(before);
  if (value === null) after.delete(key);
  else after.set(key, value);
  return after;
};

/** Not for want of anything that could be better the next time. */
const isLasting = ({ _tag }: WriteFailure): boolean =>
  _tag === "NotesDamaged" || _tag === "XmpDamaged" || _tag === "PutBack";

const smallPictures = Effect.map(
  PhotoEngine,
  (engine): DrawSmall =>
    (item) =>
      Effect.provideService(smallPicture(item), PhotoEngine, engine),
);

const writeOne = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  key: string,
  { place, item }: Waiting,
) {
  const mark = (waiting: Waiting | null) =>
    registry.update(waitingAtom, (all) => changeMap(all, key, waiting));
  if (!(yield* mayWrite({ place, item }))) {
    mark({ place, item, isBlocked: true });
    return;
  }
  // As it is now: another tab may have written it, or changed it since.
  const kept = Option.getOrNull(yield* loadRating(key));
  if (!kept) {
    mark(null);
    return;
  }
  const rating = { ...registry.get(ratingAtom(key)), ...kept };
  const error = yield* writeRating(place, item, {
    ...{ change: kept, rating },
    draw: yield* smallPictures,
  }).pipe(
    Effect.as(null),
    Effect.catch((error) =>
      Effect.as(
        Effect.logWarning(`Could not write the rating of ${item.name}:`, error),
        error,
      ),
    ),
  );
  registry.update(notWrittenAtom, (all) =>
    changeMap(all, key, error && { name: item.name, error }),
  );
  if (error) {
    if (isLasting(error)) yield* keepInFade(key);
    mark(null);
    return;
  }
  // A browser no longer reads a file that changed since it was opened.
  for (const file of [item, ...item.sidecars]) registry.refresh(fileAtom(file));
  if (yield* dropRating(key, kept)) mark(null);
});

const writeWaiting = (registry: AtomRegistry) =>
  inTurn(
    Effect.gen(function* () {
      for (const [key, waiting] of registry.get(waitingAtom)) {
        yield* writeOne(registry, key, waiting);
      }
    }),
  ).pipe(
    Effect.catch((error) =>
      Effect.logWarning("Ratings are not in the photos yet:", error),
    ),
  );

/** A photo gets stars, then a flag: both go in the file at once. */
const Rest = "1 second";

const addWaiting = (
  registry: AtomRegistry,
  photos: ReadonlyArray<Omit<Waiting, "isBlocked">>,
) =>
  registry.update(
    waitingAtom,
    (all): AllWaiting =>
      new Map([
        ...all,
        ...photos.map(
          (photo) => [photo.item.key, { ...photo, isBlocked: false }] as const,
        ),
      ]),
  );

const photosOf = (
  registry: AtomRegistry,
  keys: (key: string) => boolean,
): ReadonlyArray<Omit<Waiting, "isBlocked">> => {
  const place = registry.get(openPlaceAtom);
  if (!isProjectPlace(place)) return [];
  return registry
    .get(galleryFilesAtom)
    .filter((item) => keys(item.key) && hasFileFor(place, item))
    .map((item) => ({ place, item }));
};

const save = (changes: RatingChanges, inFiles: ReadonlySet<string>) =>
  Effect.forEach(
    changes,
    ([key, change]: readonly [string, RatingChange]) =>
      saveRating({
        ...{ ...change, key },
        ...(inFiles.has(key) && { goesTo: "file" }),
      }),
    { concurrency: 16, discard: true },
  );

interface ToKeep {
  readonly changes: RatingChanges;
  /** Only a click may have the browser ask about a folder. */
  readonly isClick: boolean;
}

/** Each change by itself: a later one does not stop those before. */
const keepChangesAtom = keepAlive(
  engineRuntime.fn(
    Effect.fnUntraced(
      function* ({ changes, isClick }: ToKeep, { registry }) {
        const photos = photosOf(registry, (key) => changes.has(key));
        const inFiles = new Set(photos.map(({ item }) => item.key));
        // At once, as a browser lets nobody ask long after a click.
        yield* Effect.all(
          [
            save(changes, inFiles),
            isClick
              ? askToWrite(registry, photos, { isAgain: false })
              : Effect.void,
          ],
          { concurrency: "unbounded" },
        );
        if (photos.length === 0) return;
        addWaiting(registry, photos);
        yield* Effect.sleep(Rest);
        yield* writeWaiting(registry);
      },
      Effect.catch((error) =>
        Effect.logWarning("Ratings last until the page closes:", error),
      ),
    ),
    { concurrent: true },
  ),
);

/** Changes the ratings of photos by their keys, at once and for good. */
export const changeRatingsAtom = writable(
  () => null,
  (ctx, changes: RatingChanges) => {
    ctx.set(noteChangesAtom, changes);
    ctx.set(keepChangesAtom, { changes, isClick: true });
  },
);

/** The same for what someone else said about them. */
export const takeRatingsAtom = writable(
  () => null,
  (ctx, changes: RatingChanges) => {
    ctx.set(noteChangesAtom, changes);
    ctx.set(keepChangesAtom, { changes, isClick: false });
  },
);

/** Goes on with what a page that closed did not write. */
export const resumeWritingAtom = engineRuntime.atom((get) => {
  // Again for each place that is opened, and each folder that is allowed.
  get(galleryFilesAtom);
  get(allowedAtom);
  return Effect.gen(function* () {
    const { waiting } = yield* get.result(keptRatingsAtom);
    // Also what came since, for a folder that is allowed only now.
    const { size } = get.registry.get(waitingAtom);
    if (waiting.size + size === 0) return;
    const photos = photosOf(get.registry, (key) => waiting.has(key));
    addWaiting(get.registry, photos);
    yield* writeWaiting(get.registry);
  });
});
