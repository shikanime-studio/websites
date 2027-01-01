import type { Entry, FileEntry, FolderEntry } from "./entry";
import type { ReadError } from "./errors";
import type { Change, Contents, NewContents, NewFile, Part } from "./vfs";
import { Effect, Exit, Layer, Stream } from "effect";
import { makeDatabase } from "./database";
import {
  Changed,
  Denied,
  Full,
  NameTaken,
  NotFound,
  Unavailable,
} from "./errors";
import { join, Root, split } from "./path";
import { Vfs } from "./vfs";

/**
 * A folder of the browser's File System API: one that the user picked, or the
 * private one that every browser has. An id is the path from there.
 */

function reasonOf(cause: unknown, id: string) {
  switch (cause instanceof DOMException && cause.name) {
    // The second is a file where a folder was asked for, or the reverse.
    case "NotFoundError":
    case "TypeMismatchError":
      return new NotFound({ id });
    case "NotAllowedError":
    case "NoModificationAllowedError":
      return new Denied();
    default:
      return new Unavailable({ message: String(cause), where: "browser" });
  }
}

const attempt = <A>(id: string, run: () => Promise<A>) =>
  Effect.tryPromise({ try: run, catch: (cause) => reasonOf(cause, id) });

const attemptWrite = <A>(id: string, run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (cause) =>
      cause instanceof DOMException && cause.name === "QuotaExceededError"
        ? new Full()
        : reasonOf(cause, id),
  });

const isFile = (handle: FileSystemHandle): handle is FileSystemFileHandle =>
  handle.kind === "file";

const entryOf = (id: string, file: File): FileEntry => ({
  ...{ kind: "file", id, name: file.name, size: file.size },
  modifiedAt: file.lastModified,
  revision: `${file.size}-${file.lastModified}`,
});

const checkRevision = (id: string, file: File, over: string | undefined) =>
  over === undefined || over === entryOf(id, file).revision
    ? Effect.void
    : Effect.fail(new Changed({ id }));

/**
 * The browser writes to a copy, which takes the file's place on `close`. That
 * is up to the browser: only its own storage has another way, in a worker.
 */
const throughCopy = <E>(
  id: string,
  handle: FileSystemFileHandle,
  options: FileSystemCreateWritableOptions,
  write: (writable: FileSystemWritableFileStream) => Effect.Effect<void, E>,
) =>
  Effect.acquireUseRelease(
    attemptWrite(id, () => handle.createWritable(options)),
    (writable) =>
      Effect.andThen(
        write(writable),
        attemptWrite(id, () => writable.close()),
      ),
    (writable, exit) =>
      Exit.isSuccess(exit)
        ? Effect.void
        : Effect.ignore(Effect.tryPromise(() => writable.abort())),
  );

const pour = <E>(
  id: string,
  handle: FileSystemFileHandle,
  { bytes }: Contents<E>,
) =>
  throughCopy(id, handle, { keepExistingData: false }, (writable) =>
    Stream.runForEach(bytes, (chunk) =>
      attemptWrite(id, () => writable.write(chunk)),
    ),
  );

/** Moves what comes behind the change, if that is longer or shorter. */
const patchFile = (
  id: string,
  handle: FileSystemFileHandle,
  file: File,
  { offset, length, bytes }: Change,
) =>
  throughCopy(id, handle, { keepExistingData: true }, (writable) =>
    attemptWrite(id, async () => {
      await writable.write({ type: "write", position: offset, data: bytes });
      if (bytes.length === length) return;
      // By reference, so that the browser copies it from file to file.
      const data = file.slice(offset + length);
      const position = offset + bytes.length;
      await writable.write({ type: "write", position, data });
      await writable.truncate(position + data.size);
    }),
  );

const folderEntry = (id: string): FolderEntry => ({
  ...{ kind: "folder", id, name: split(id).name },
});

/** What a folder holds, or nothing for a file that is gone since. */
const childOf =
  (folder: string) =>
  (child: FileSystemHandle): Effect.Effect<readonly Entry[], ReadError> => {
    const id = join(folder, child.name);
    if (!isFile(child)) return Effect.succeed([folderEntry(id)]);
    return attempt(id, () => child.getFile()).pipe(
      Effect.map((found) => [entryOf(id, found)]),
      Effect.catchTag("NotFound", () => Effect.succeed([])),
    );
  };

/** Finds things in the folder by their ids. */
function handlesIn(directory: FileSystemDirectoryHandle) {
  const openFolder = (id: string) =>
    attempt(id, async () => {
      let folder = directory;
      for (const name of id === Root ? [] : id.split("/")) {
        folder = await folder.getDirectoryHandle(name);
      }
      return folder;
    });
  const openFile = Effect.fnUntraced(function* (id: string) {
    const { folder, name } = split(id);
    // The browser throws a TypeError for an empty name.
    if (name === "") return yield* new NotFound({ id });
    const parent = yield* openFolder(folder);
    return yield* attempt(id, () => parent.getFileHandle(name));
  });
  const file = (id: string) =>
    Effect.flatMap(openFile(id), (handle) =>
      attempt(id, () => handle.getFile()),
    );
  const isThere = (found: Effect.Effect<unknown, ReadError>) =>
    found.pipe(
      Effect.as(true),
      Effect.catchTag("NotFound", () => Effect.succeed(false)),
    );
  const checkFree = Effect.fnUntraced(function* (id: string, name: string) {
    if ((yield* isThere(openFile(id))) || (yield* isThere(openFolder(id)))) {
      return yield* new NameTaken({ name });
    }
  });

  return { openFolder, openFile, file, checkFree };
}

type Handles = ReturnType<typeof handlesIn>;

const readsOf = ({ openFolder, file }: Handles) => ({
  list: Effect.fnUntraced(function* (folder: string) {
    const handle = yield* openFolder(folder);
    const found = yield* Stream.fromAsyncIterable(handle.values(), (cause) =>
      reasonOf(cause, folder),
    ).pipe(Stream.runCollect);
    const entries = yield* Effect.forEach(found, childOf(folder), {
      concurrency: 16,
    });
    return entries.flat();
  }),
  stat: (id: string) =>
    file(id).pipe(
      Effect.map((found) => entryOf(id, found)),
      Effect.catchTag("NotFound", () =>
        Effect.as(openFolder(id), folderEntry(id)),
      ),
    ),
  // By reference: a browser reads a file only where it is looked at.
  file,
  read: (id: string, part?: Part) =>
    Stream.unwrap(
      Effect.map(file(id), (found) => {
        const { offset, length } = part ?? { offset: 0, length: found.size };
        return Stream.fromReadableStream({
          evaluate: () => found.slice(offset, offset + length).stream(),
          onError: (cause) => reasonOf(cause, id),
        });
      }),
    ),
});

/** Writes files, each in one step. */
const writesOf = ({ openFolder, openFile, file, checkFree }: Handles) => ({
  create: Effect.fnUntraced(function* <E>(added: NewFile<E>) {
    const id = join(added.folder, added.name);
    const parent = yield* openFolder(added.folder);
    yield* checkFree(id, added.name);
    const handle = yield* attemptWrite(id, () =>
      parent.getFileHandle(added.name, { create: true }),
    );
    // Until it is written, the file is there and empty.
    const undo = Effect.tryPromise(() => parent.removeEntry(added.name));
    yield* pour(id, handle, added).pipe(
      Effect.onExit((exit) =>
        Exit.isSuccess(exit) ? Effect.void : Effect.ignore(undo),
      ),
    );
    return entryOf(id, yield* file(id));
  }),
  replace: Effect.fnUntraced(function* <E>(
    id: string,
    contents: NewContents<E>,
  ) {
    const handle = yield* openFile(id);
    yield* checkRevision(id, yield* file(id), contents.over);
    yield* pour(id, handle, contents);
    return entryOf(id, yield* file(id));
  }),
  patch: Effect.fnUntraced(function* (id: string, change: Change) {
    const handle = yield* openFile(id);
    const now = yield* file(id);
    yield* checkRevision(id, now, change.over);
    yield* patchFile(id, handle, now, change);
    return entryOf(id, yield* file(id));
  }),
});

const foldersOf = ({ openFolder, checkFree }: Handles) => ({
  makeFolder: Effect.fnUntraced(function* (folder: string, name: string) {
    const id = join(folder, name);
    const parent = yield* openFolder(folder);
    yield* checkFree(id, name);
    yield* attemptWrite(id, () =>
      parent.getDirectoryHandle(name, { create: true }),
    );
    return folderEntry(id);
  }),
  remove: Effect.fnUntraced(function* (id: string) {
    const { folder, name } = split(id);
    // There is always a root.
    if (name === "") return yield* new NotFound({ id });
    const parent = yield* openFolder(folder);
    yield* attempt(id, () => parent.removeEntry(name, { recursive: true }));
  }),
});

export function makeDirectory(
  directory: FileSystemDirectoryHandle,
): typeof Vfs.Service {
  const handles = handlesIn(directory);
  return Vfs.from({
    // Another program can write between the check and the write.
    abilities: { isShared: false, isOffline: true, isGuarded: false },
    root: Root,
    ...readsOf(handles),
    ...writesOf(handles),
    ...foldersOf(handles),
  });
}

/** A folder that the user picked. */
export const layerDirectory = (
  directory: FileSystemDirectoryHandle,
): Layer.Layer<Vfs> => Layer.succeed(Vfs, makeDirectory(directory));

/** The names that `layerPrivate` was given here before. */
export const privateNames: Effect.Effect<readonly string[], ReadError> =
  attempt("", async () => {
    const root = await navigator.storage.getDirectory();
    const names: string[] = [];
    for await (const name of root.keys()) names.push(name);
    return names;
  });

/** Removes one of them, with all that is in it. */
export const erasePrivate = (name: string): Effect.Effect<void, ReadError> =>
  attempt(name, async () => {
    const root = await navigator.storage.getDirectory();
    await root.removeEntry(name, { recursive: true });
  });

/**
 * The browser's own storage for this site, which needs no permission. A
 * browser may empty it, so it can hold a copy but not the only one.
 */
export const layerPrivate = (name: string): Layer.Layer<Vfs, ReadError> =>
  Layer.effect(
    Vfs,
    attempt(name, async () => {
      const root = await navigator.storage.getDirectory();
      return makeDirectory(
        await root.getDirectoryHandle(name, { create: true }),
      );
    }),
  );

const isRefused = (cause: unknown): boolean =>
  cause instanceof DOMException && cause.name === "SecurityError";

/**
 * The same, and in a browser that refuses such a storage, a database. Firefox
 * does so in a private window, for as long as that is open.
 */
export const layerBrowser = (name: string): Layer.Layer<Vfs, ReadError> =>
  Layer.unwrap(
    attempt(name, () =>
      navigator.storage.getDirectory().then(
        () => layerPrivate(name),
        (cause: unknown) =>
          isRefused(cause)
            ? Layer.succeed(Vfs, makeDatabase(name))
            : Promise.reject(cause),
      ),
    ),
  );
