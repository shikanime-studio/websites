import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { FileItem } from "../photos/fs";
import type { ProjectPlace } from "../projects/project-place";
import type { RatingChange, RatingChanges } from "./ratings";
import type { WriteFailure } from "./write-files";
import { browserTurn } from "@shikanime-studio/vfs";
import { Effect, Option } from "effect";
import { fn, keepAlive, make, writable } from "effect/reactivity/Atom";
import { galleryFilesAtom } from "../photos/gallery-files-atom";
import { fileAtom } from "../photos/photo-atoms";
import { permissionOf } from "../projects/folder-store";
import { isHandle } from "../projects/place";
import { isProjectPlace } from "../projects/project-place";
import { openPlaceAtom } from "../ui-atoms";
import { keptRatingsAtom, noteChangesAtom, ratingAtom } from "./ratings-atoms";
import {
  dropRating,
  keepInFade,
  loadRating,
  saveRating,
} from "./ratings-store";
import { hasFileFor, homeOf, writeRating } from "./write-files";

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

/** A photo that was left as it is, and why. */
export interface NotWritten {
  readonly name: string;
  readonly error: WriteFailure;
}
export const notWrittenAtom = keepAlive(
  make<ReadonlyMap<string, NotWritten>>(new Map()),
);

/** How many photos of the open project wait for a permission. */
export const blockedCountAtom = make((get) => {
  const vfs = get(openPlaceAtom)?.vfs;
  const all = [...get(waitingAtom).values()];
  return all.filter(({ place, isBlocked }) => isBlocked && place.vfs === vfs)
    .length;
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

/** Folders that the person said no to are not asked about again by themselves. */
const refused = new WeakSet<FileSystemDirectoryHandle>();

/** Whether the browser lets Fade write there. Only a click may ask. */
const mayWrite = (
  place: ProjectPlace,
  item: FileItem,
  how: "queryPermission" | "requestPermission",
): Effect.Effect<boolean> => {
  const kept = homeOf(place, item)?.kept;
  return isHandle(kept)
    ? permissionOf(kept, how, "readwrite")
    : Effect.succeed(kept === "browser");
};

const ask = Effect.fnUntraced(function* (
  photos: ReadonlyArray<Pick<Waiting, "place" | "item">>,
  { isAgain }: { readonly isAgain: boolean },
) {
  // One question for each folder.
  const byFolder = new Map(
    photos.map((one) => [homeOf(one.place, one.item)?.kept, one] as const),
  );
  for (const [kept, { place, item }] of byFolder) {
    if (!isHandle(kept) || (!isAgain && refused.has(kept))) continue;
    if (yield* mayWrite(place, item, "queryPermission")) continue;
    const isAllowed = yield* mayWrite(place, item, "requestPermission");
    if (isAllowed) refused.delete(kept);
    else refused.add(kept);
  }
});

/** Only one tab writes at a time, and only one photo. */
const inTurn = browserTurn("fade-photo-ratings");

/** Not for want of anything that could be better the next time. */
const isLasting = ({ _tag }: WriteFailure): boolean =>
  _tag === "NotesDamaged" || _tag === "XmpDamaged" || _tag === "PutBack";

const writeOne = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  key: string,
  { place, item }: Waiting,
) {
  const mark = (waiting: Waiting | null) =>
    registry.update(waitingAtom, (all) => changeMap(all, key, waiting));
  if (!(yield* mayWrite(place, item, "queryPermission"))) {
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
  const error = yield* writeRating(place, item, kept, rating).pipe(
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

/** Each change by itself: a later one does not stop those before. */
const keepChangesAtom = keepAlive(
  fn(
    Effect.fnUntraced(
      function* (changes: RatingChanges, { registry }) {
        const photos = photosOf(registry, (key) => changes.has(key));
        const inFiles = new Set(photos.map(({ item }) => item.key));
        // At once, as a browser lets nobody ask long after a click.
        yield* Effect.all(
          [save(changes, inFiles), ask(photos, { isAgain: false })],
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
    ctx.set(keepChangesAtom, changes);
  },
);

/** Asks once more to write in the folders. Run it in the click. */
export const allowWritingAtom = keepAlive(
  fn(
    Effect.fnUntraced(function* (_: void, { registry }) {
      yield* ask([...registry.get(waitingAtom).values()], { isAgain: true });
      yield* writeWaiting(registry);
    }),
  ),
);

/** Goes on with what a page that closed did not write. */
export const resumeWritingAtom = make((get) => {
  // Again for each place that is opened.
  get(galleryFilesAtom);
  return Effect.gen(function* () {
    const { waiting } = yield* get.result(keptRatingsAtom);
    if (waiting.size === 0) return;
    const photos = photosOf(get.registry, (key) => waiting.has(key));
    if (photos.length === 0) return;
    addWaiting(get.registry, photos);
    yield* writeWaiting(get.registry);
  });
});
