import type { FileEntry } from "@shikanime-studio/vfs";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { EditsStore } from "../edits/edits-store";
import type { Failure } from "../failures";
import type { Place } from "../projects/place";
import { Effect, Queue, Ref, Schedule, Semaphore, Stream } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import {
  keepAlive,
  make,
  withEquality,
  writable,
} from "effect/reactivity/Atom";
import { arrive } from "../camera/arrival";
import { PAGE_POLICY } from "../config";
import { isExport } from "../export/export";
import { isPhotoName } from "../photos/fs";
import { galleryFilesAtom } from "../photos/gallery-files-atom";
import { listingAtom } from "../photos/photo-atoms";
import { folderPlace, isHandle, isSamePlace } from "../projects/place";
import {
  addTo,
  newPhotoOf,
  projectRuntime,
  refreshOpened,
  wantedFiles,
} from "../projects/project-atoms";
import { isProjectPlace } from "../projects/project-place";
import { keptOf } from "../projects/projects";
import { openPlaceAtom } from "../ui-atoms";
import { canWatch, changesIn, Watch, wholeOf } from "./watch";

/** Takes in what other programs save in the folders of the open photos. */

/** What is watched, and the files that are no longer new in each source. */
interface Watched {
  readonly place: Place;
  readonly known: Map<string, Set<string>>;
}

const wantedAtom = keepAlive(make<Watched | null>(null));

/** Whether new photos of what is open are wanted. Each project has to ask. */
export const isWatchingAtom = writable(
  (get) => {
    const wanted = get(wantedAtom);
    return wanted !== null && isSamePlace(wanted.place, get(openPlaceAtom));
  },
  (ctx, isWanted: boolean) => {
    const place = isWanted ? ctx.get(openPlaceAtom) : null;
    ctx.set(wantedAtom, place && { place, known: new Map() });
  },
);

/** A folder that is open, by itself or as a source of a project. */
export interface OpenFolder {
  readonly source: string;
  readonly folder: FileSystemDirectoryHandle;
}

const openFolders = (place: Place | null): readonly OpenFolder[] => {
  if (!isProjectPlace(place)) {
    return place && isHandle(place.kept)
      ? [{ source: "", folder: place.kept }]
      : [];
  }
  return place.project.sources.flatMap((source) => {
    const folder = keptOf(source);
    return isHandle(folder) ? [{ source: source.id, folder }] : [];
  });
};

/** They stay the same when photos are added, though their handles don't. */
export const openFoldersAtom = make((get) =>
  openFolders(get(openPlaceAtom)),
).pipe(
  withEquality(
    (one: readonly OpenFolder[], other: readonly OpenFolder[]) =>
      one.length === other.length &&
      one.every(({ source }, index) => source === other[index]?.source),
  ),
);

/** Puts files of a folder in what is open, and says what they are called there. */
const takeIn = Effect.fnUntraced(function* (
  { source, folder }: OpenFolder,
  files: readonly FileEntry[],
  registry: AtomRegistry,
) {
  const place = registry.get(openPlaceAtom);
  if (!isProjectPlace(place)) {
    if (place) registry.refresh(listingAtom(place));
    return files.map(({ name }) => name);
  }
  const addition = { kept: folder, name: folder.name, isWhole: false };
  const project = yield* addTo(
    place.project.id,
    [{ ...addition, files: files.map(newPhotoOf) }],
    registry,
  );
  yield* refreshOpened(project, registry);
  const ids = new Set(files.map(({ id }) => id));
  return project.photos
    .filter((photo) => photo.source === source && ids.has(photo.file))
    .map(({ name }) => name);
});

/** Files of photos that another program saved, and that were not taken in. */
const newIn = Effect.fnUntraced(function* (
  folder: FileSystemDirectoryHandle,
  known: ReadonlySet<string>,
) {
  const files = yield* wantedFiles(folderPlace(folder));
  return yield* Effect.filter(
    files.filter(({ id, name }) => !known.has(id) && isPhotoName(name)),
    ({ name }) => Effect.map(isExport(folder, name), (isOurs) => !isOurs),
  );
});

type Take = (
  files: readonly FileEntry[],
) => Effect.Effect<void, Failure, EditsStore>;

/** Takes what is new, once it is whole, until all of it is. */
const lookIn = Effect.fnUntraced(function* (
  folder: FileSystemDirectoryHandle,
  known: Set<string>,
  take: Take,
) {
  let before = new Map<string, FileEntry>();
  while (true) {
    const { whole, growing } = wholeOf(yield* newIn(folder, known), before);
    if (whole.length > 0) yield* take(whole);
    for (const { id } of whole) known.add(id);
    if (growing.length === 0) return;
    before = new Map(growing.map((file) => [file.id, file]));
    yield* Effect.sleep(PAGE_POLICY.rest.arrival);
  }
});

/**
 * Watches one folder until that fails. What was in it at first is not new. That
 * is only asked once, so that what came while it could not be read still is.
 */
const watchOne = Effect.fnUntraced(function* (
  { source, folder }: OpenFolder,
  known: Watched["known"],
  take: Take,
  looked: Effect.Effect<void>,
) {
  yield* changesIn(folder).pipe(
    Stream.runForEach(
      Effect.fnUntraced(function* () {
        const seen = known.get(source);
        if (seen) yield* lookIn(folder, seen, take);
        else {
          const files = yield* wantedFiles(folderPlace(folder));
          known.set(source, new Set(files.map(({ id }) => id)));
        }
        yield* looked;
      }),
    ),
  );
});

/** All folders of what is open, each for itself. */
const watchAll = Effect.fnUntraced(function* (
  folders: readonly OpenFolder[],
  known: Watched["known"],
  registry: AtomRegistry,
  tell: (watch: Watch) => Effect.Effect<void>,
) {
  const newest = registry.get(galleryFilesAtom).at(-1)?.name ?? null;
  const last = yield* Ref.make<string | null>(newest);
  const count = yield* Ref.make(0);
  const watching = Effect.flatMap(Ref.get(count), (count) =>
    tell(Watch.Watching({ count })),
  );
  const oneAtATime = yield* Semaphore.make(1);
  const watchSource = ({ source }: OpenFolder) =>
    Effect.suspend(() => {
      // Its handle may be another one since the last time.
      const now = openFolders(registry.get(openPlaceAtom));
      const open = now.find((one) => one.source === source);
      if (!open) return Effect.never;
      const take: Take = (files) =>
        arrive(takeIn(open, files, registry), last, registry).pipe(
          Effect.andThen(Ref.update(count, (before) => before + files.length)),
          Semaphore.withPermit(oneAtATime),
        );
      return watchOne(open, known, take, watching);
    }).pipe(
      Effect.tapCause((cause) => tell(Watch.Stopped({ cause }))),
      Effect.retry(Schedule.spaced(PAGE_POLICY.round.waiting)),
      Effect.orDie,
    );
  yield* Effect.forEach(folders, watchSource, {
    ...{ concurrency: "unbounded", discard: true },
  });
});

const heardAtom = projectRuntime.atom((get) => {
  const wanted = get(wantedAtom);
  const folders = get(openFoldersAtom);
  if (!wanted || !get(isWatchingAtom) || folders.length === 0) {
    return Stream.empty;
  }
  return Stream.callback<Watch, never, EditsStore>((queue) =>
    watchAll(folders, wanted.known, get.registry, (watch) =>
      Queue.offer(queue, watch),
    ),
  );
});

/** Kept, so that photos still come when someone goes to another page. */
export const watchAtom = keepAlive(
  make((get): Watch => {
    const canCome = canWatch() && get(openFoldersAtom).length > 0;
    if (!canCome || !get(isWatchingAtom)) return Watch.Off();
    return AsyncResult.getOrElse(get(heardAtom), () =>
      Watch.Watching({ count: 0 }),
    );
  }),
);
