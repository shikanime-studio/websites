import type {
  Entry,
  FileEntry,
  ReadError,
  Vfs,
  WriteError,
} from "@shikanime-studio/vfs";
import type { KeyValueStoreError } from "effect/persistence/KeyValueStore";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { PhotoEdits } from "../edits/edits";
import type { EditsTooNew, EditsUnreadable } from "../edits/written-edits";
import type { FileItem } from "../photos/fs";
import { contentsOf, freeName } from "@shikanime-studio/vfs";
import { Effect, Option } from "effect";
import { isUntouched, sameHistory } from "../edits/edits-merge";
import { editsHere, takeEdits } from "../edits/exchange-edits";
import { readEdits, writeEdits } from "../edits/written-edits";
import { EditsEnding } from "../photos/fs";
import { plainName } from "../projects/place";

/**
 * Keeps a folder of the drive like the one that is open: its photos go up, and
 * edits go both ways.
 *
 * Nothing is ever taken away, on either side. Photos are not changed by Fade,
 * so one that is there with another size is another photo, and is left alone.
 * Edits are files of their own beside the photo. Two devices that write them at
 * once both keep theirs: the second is refused, reads again, and merges.
 */

type Drive = typeof Vfs.Service;

/** All that Fade puts in the drive is in this folder. */
export const Home = "Fade";
/** In there, that of the effects. Folders with photos have other names. */
export const PluginsFolder = "Plugins";

/** The folder of this name, which is made when it is not there. */
export const folderIn = Effect.fnUntraced(function* (
  drive: Drive,
  parent: string,
  name: string,
) {
  const find = Effect.map(drive.list(parent), (entries) =>
    entries.find((entry) => entry.kind === "folder" && entry.name === name),
  );
  const found = yield* find;
  if (found) return found.id;
  return yield* drive.makeFolder(parent, name).pipe(
    Effect.map(({ id }) => id),
    // Another device made it just now. Or it is a file.
    Effect.catchTag("NameTaken", (taken) =>
      Effect.flatMap(find, (entry) =>
        entry ? Effect.succeed(entry.id) : Effect.fail(taken),
      ),
    ),
  );
});

/**
 * The folder of the drive for a folder of this name, which another device may
 * have made. `used` are those that this device syncs with other folders.
 */
export const driveFolderFor = Effect.fnUntraced(function* (
  drive: Drive,
  folder: string,
  used: ReadonlySet<string>,
) {
  const home = yield* folderIn(drive, drive.root, Home);
  const entries = yield* drive.list(home);
  const wanted = plainName(folder);
  const others = entries.filter(
    ({ kind, id }) => kind === "file" || used.has(id),
  );
  const name = freeName(
    wanted,
    new Set([PluginsFolder, ...others.map(({ name }) => name)]),
  );
  return yield* folderIn(drive, home, name);
});

/** What was the same on both sides, so that it is not read again. */
export type Settled = Map<
  string,
  { readonly revision: string; readonly edits: PhotoEdits }
>;

export interface Pair {
  readonly drive: Drive;
  /** The folder of the drive. */
  readonly folder: string;
  readonly photos: readonly FileItem[];
}

const fileNamed = (
  drive: Drive,
  folder: string,
  name: string,
): Effect.Effect<FileEntry | undefined, ReadError> =>
  Effect.map(drive.list(folder), (entries) =>
    entries.find(
      (entry): entry is FileEntry =>
        entry.kind === "file" && entry.name === name,
    ),
  );

/** Someone else was first. */
export const isOvertaken = ({ _tag }: { readonly _tag: string }): boolean =>
  _tag === "Changed" || _tag === "NameTaken" || _tag === "NotFound";
/** This often in a row at most. The next round tries again. */
const Attempts = 5;

/** Has both sides hold the same edits of one photo. */
const syncPhotoEdits = Effect.fnUntraced(function* (
  { drive, folder }: Pair,
  photo: Pick<FileItem, "name" | "key">,
  listed: FileEntry | undefined,
  settled: Settled,
  registry: AtomRegistry,
) {
  const { key } = photo;
  const name = `${photo.name}${EditsEnding}`;
  let there = listed;

  const once = Effect.gen(function* () {
    const mine = yield* editsHere(key, registry);
    const known = settled.get(name);
    if (!there) {
      // Someone who only looked at a photo has nothing to keep.
      if (!mine || isUntouched(mine)) return;
      const contents = contentsOf(new Blob([writeEdits(mine)]));
      const { revision } = yield* drive.create({ folder, name, ...contents });
      settled.set(name, { revision, edits: mine });
      return;
    }
    const { id, revision } = there;
    if (
      known?.revision === revision &&
      mine &&
      sameHistory(mine, known.edits)
    ) {
      return;
    }
    const file = yield* drive.file(id);
    const theirs = yield* Effect.fromResult(
      readEdits(yield* Effect.promise(() => file.text())),
    );
    const all = yield* takeEdits(key, theirs, registry);
    if (sameHistory(all, theirs)) {
      settled.set(name, { revision, edits: all });
      return;
    }
    const written = yield* drive.replace(id, {
      ...contentsOf(new Blob([writeEdits(all)])),
      over: revision,
    });
    settled.set(name, { revision: written.revision, edits: all });
  });

  yield* once.pipe(
    Effect.tapError((error) =>
      isOvertaken(error)
        ? Effect.map(fileNamed(drive, folder, name), (found) => {
            there = found;
          })
        : Effect.void,
    ),
    Effect.retry({ times: Attempts, while: isOvertaken }),
  );
});

/** What a round could not do for a photo, and why. */
export interface Problem {
  readonly name: string;
  readonly error:
    | ReadError
    | WriteError
    | KeyValueStoreError
    | EditsTooNew
    | EditsUnreadable;
}

/** Without the drive there is no use in going on with the other photos. */
const stopsAll = ({ _tag }: { readonly _tag: string }): boolean =>
  _tag === "Denied" ||
  _tag === "Unavailable" ||
  _tag === "Full" ||
  _tag === "StudioFull";

const isPhoto = ({ mimeType }: FileItem) => mimeType?.startsWith("image/");
/** Each photo has edits of its own, also those that go with another. */
const photosOf = ({ photos }: Pair): readonly FileItem[] =>
  photos.flatMap((item) => [item, ...item.sidecars]).filter(isPhoto);

/** Those in the drive under this name, or nothing. */
const listing = ({ drive, folder }: Pair) =>
  Effect.map(
    drive.list(folder),
    (entries) => new Map(entries.map((entry) => [entry.name, entry])),
  );

/**
 * Whether two are the same photo. Stars that were written into one of them can
 * have made it larger, since it was added or since it was listed.
 */
const isSame = (
  { size, addedSize, read }: FileItem,
  other: Entry | undefined,
): Effect.Effect<boolean> => {
  if (other?.kind !== "file") return Effect.succeed(false);
  if (other.size === size || other.size === addedSize) {
    return Effect.succeed(true);
  }
  return Effect.map(read, (file) => file.size === other.size).pipe(
    Effect.orElseSucceed(() => false),
  );
};

/** Runs for each photo, and gathers what went wrong with single ones. */
const forEachPhoto = <E extends Problem["error"], R>(
  photos: readonly FileItem[],
  concurrency: number,
  run: (photo: FileItem) => Effect.Effect<void, E, R>,
) =>
  Effect.gen(function* () {
    const problems: Problem[] = [];
    yield* Effect.forEach(
      photos,
      (photo) =>
        run(photo).pipe(
          Effect.catchIf(
            (error) => !stopsAll(error),
            (error) =>
              Effect.sync(
                () => void problems.push({ name: photo.name, error }),
              ),
          ),
        ),
      { concurrency, discard: true },
    );
    return problems;
  });

/**
 * One round of edits, both ways. Those of a photo wait until it is in the
 * drive: a name alone does not tell that two devices mean the same photo.
 */
export const syncEdits = Effect.fnUntraced(function* (
  pair: Pair,
  settled: Settled,
  registry: AtomRegistry,
) {
  const there = yield* listing(pair);
  const photos = yield* Effect.filter(photosOf(pair), (photo) =>
    isSame(photo, there.get(photo.name)),
  );
  return yield* forEachPhoto(photos, 4, (photo) => {
    const edits = there.get(`${photo.name}${EditsEnding}`);
    const listed = edits?.kind === "file" ? edits : undefined;
    return syncPhotoEdits(pair, photo, listed, settled, registry);
  });
});

export interface Progress {
  readonly done: number;
  readonly total: number;
}

/** Sends the photos that the drive does not have. */
export const sendPhotos = Effect.fnUntraced(function* (
  pair: Pair,
  onProgress: (progress: Progress) => Effect.Effect<void>,
) {
  const { drive, folder } = pair;
  const there = yield* listing(pair);
  const missing = photosOf(pair).filter(({ name }) => !there.has(name));
  let done = 0;
  const total = missing.length;
  const problems = yield* Effect.andThen(
    onProgress({ done, total }),
    forEachPhoto(missing, 2, ({ name, read }) =>
      Effect.gen(function* () {
        const file = yield* Effect.option(read);
        if (Option.isSome(file)) {
          yield* drive
            .create({ folder, name, ...contentsOf(file.value) })
            // Another device was first. The next round compares them.
            .pipe(Effect.catchTag("NameTaken", () => Effect.void));
        }
        yield* onProgress({ done: ++done, total });
      }),
    ),
  );
  /** Of the same name, and yet another photo. Both are left alone. */
  const strangers = yield* Effect.filter(
    photosOf(pair).filter(({ name }) => there.has(name)),
    (photo) =>
      Effect.map(isSame(photo, there.get(photo.name)), (isOne) => !isOne),
  );
  return { problems, strangers: strangers.map(({ name }) => name) };
});
