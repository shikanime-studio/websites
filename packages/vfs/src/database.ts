import type { FileEntry, FolderEntry } from "./entry";
import type { ReadError } from "./errors";
import type { NewContents, NewFile, Part } from "./vfs";
import { Clock, Effect, Schema, Stream } from "effect";
import { Changed, Full, NameTaken, NotFound, Unavailable } from "./errors";
import { join, Root } from "./path";
import { Vfs } from "./vfs";

/**
 * Files in IndexedDB, for a browser that has no file system of its own for the
 * site: a private window of Firefox keeps a database and refuses the rest. An
 * id is the path, as it is in a folder.
 */

const KeptSchema = Schema.Struct({
  folder: Schema.String,
  name: Schema.String,
  /** What a file holds. A folder has nothing here. */
  file: Schema.optional(
    Schema.Struct({
      blob: Schema.instanceOf(Blob),
      modifiedAt: Schema.Finite,
      revision: Schema.String,
    }),
  ),
});
type Kept = typeof KeptSchema.Type;
type KeptFile = Kept & { readonly file: NonNullable<Kept["file"]> };

const Entries = "entries";
const InFolder = "folder";

const isKept = Schema.is(KeptSchema);
const isFile = (kept: unknown): kept is KeptFile =>
  isKept(kept) && kept.file !== undefined;
const isFolder = (kept: unknown): boolean =>
  isKept(kept) && kept.file === undefined;

const fileEntry = ({ folder, name, file }: KeptFile): FileEntry => ({
  ...{ kind: "file", id: join(folder, name), name, size: file.blob.size },
  ...{ modifiedAt: file.modifiedAt, revision: file.revision },
});
const folderEntry = ({ folder, name }: Kept): FolderEntry => ({
  ...{ kind: "folder", id: join(folder, name), name },
});
const entryOf = (kept: Kept) =>
  isFile(kept) ? fileEntry(kept) : folderEntry(kept);

const reasonOf = (cause: unknown) =>
  new Unavailable({ message: String(cause), where: "browser" });
const attempt = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({ try: run, catch: reasonOf });
const attemptWrite = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (cause) =>
      cause instanceof DOMException && cause.name === "QuotaExceededError"
        ? new Full()
        : reasonOf(cause),
  });

const answerOf = <A>(request: IDBRequest<A>): Promise<A> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const endOf = (transaction: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });

const openDatabase = (name: string) =>
  Effect.acquireRelease(
    attempt(() => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => {
        request.result
          .createObjectStore(Entries)
          .createIndex(InFolder, "folder");
      };
      return answerOf(request);
    }),
    (database) => Effect.sync(() => database.close()),
  );

/** All that is in a folder, however deep: "0" comes right after "/". */
const insideOf = (id: string) =>
  IDBKeyRange.bound(`${id}/`, `${id}0`, false, true);

function entriesIn(name: string) {
  const open = openDatabase(name);
  const look = <A>(ask: (store: IDBObjectStore) => IDBRequest<A>) =>
    Effect.flatMap(open, (database) =>
      attempt(() =>
        answerOf(
          ask(database.transaction(Entries, "readonly").objectStore(Entries)),
        ),
      ),
    ).pipe(Effect.scoped);
  /**
   * Looks and writes in one go, so that no other tab comes between. `change`
   * may wait for nothing but the store, or the browser ends it too early.
   */
  const change = <A, E>(
    change: (store: IDBObjectStore) => Promise<Effect.Effect<A, E>>,
  ) =>
    Effect.flatMap(open, (database) =>
      attemptWrite(async () => {
        const transaction = database.transaction(Entries, "readwrite");
        const [answer] = await Promise.all([
          change(transaction.objectStore(Entries)),
          endOf(transaction),
        ]);
        return answer;
      }),
    ).pipe(Effect.flatten, Effect.scoped);
  const find = Effect.fnUntraced(function* (id: string) {
    const kept = yield* look((store): IDBRequest<unknown> => store.get(id));
    return isKept(kept) ? kept : yield* new NotFound({ id });
  });
  const findFile = Effect.fnUntraced(function* (id: string) {
    const kept = yield* find(id);
    return isFile(kept) ? kept : yield* new NotFound({ id });
  });
  const checkFolder = (id: string): Effect.Effect<void, ReadError> =>
    id === Root
      ? Effect.void
      : Effect.flatMap(find(id), (kept) =>
          isFolder(kept) ? Effect.void : Effect.fail(new NotFound({ id })),
        );
  return { look, change, find, findFile, checkFolder };
}

type Store = ReturnType<typeof entriesIn>;

const readsOf = ({ look, find, findFile, checkFolder }: Store) => ({
  list: Effect.fnUntraced(function* (folder: string) {
    yield* checkFolder(folder);
    const found = yield* look((store): IDBRequest<unknown[]> =>
      store.index(InFolder).getAll(folder),
    );
    return found.filter(isKept).map(entryOf);
  }),
  stat: (id: string) => Effect.map(find(id), entryOf),
  // By reference: the browser reads the contents where they are looked at.
  file: (id: string) =>
    Effect.map(
      findFile(id),
      ({ name, file }) =>
        new File([file.blob], name, { lastModified: file.modifiedAt }),
    ),
  read: (id: string, part?: Part) =>
    Stream.unwrap(
      Effect.map(findFile(id), ({ file: { blob } }) => {
        const { offset, length } = part ?? { offset: 0, length: blob.size };
        return Stream.fromReadableStream({
          evaluate: () => blob.slice(offset, offset + length).stream(),
          onError: reasonOf,
        });
      }),
    ),
});

/** What a file holds from now on. */
const fileOf = <E>({ bytes }: NewContents<E>) =>
  Effect.gen(function* () {
    const blob = new Blob(yield* Stream.runCollect(bytes));
    const modifiedAt = yield* Clock.currentTimeMillis;
    return { blob, modifiedAt, revision: crypto.randomUUID() };
  });

/** Adds something, unless its folder is gone or has one of that name. */
const addTo = ({ change }: Store, added: Kept) => {
  const { folder, name } = added;
  const id = join(folder, name);
  type Answer = Effect.Effect<void, NameTaken | NotFound>;
  return change(async (store): Promise<Answer> => {
    if (folder !== Root && !isFolder(await answerOf(store.get(folder)))) {
      return Effect.fail(new NotFound({ id: folder }));
    }
    if ((await answerOf(store.count(id))) > 0) {
      return Effect.fail(new NameTaken({ name }));
    }
    await answerOf(store.add(added, id));
    return Effect.void;
  });
};

const writesOf = (entries: Store) => ({
  create: Effect.fnUntraced(function* <E>(added: NewFile<E>) {
    const { folder, name } = added;
    const kept = { folder, name, file: yield* fileOf(added) };
    yield* addTo(entries, kept);
    return fileEntry(kept);
  }),
  replace: Effect.fnUntraced(function* <E>(
    id: string,
    contents: NewContents<E>,
  ) {
    const file = yield* fileOf(contents);
    type Answer = Effect.Effect<FileEntry, Changed | NotFound>;
    return yield* entries.change(async (store): Promise<Answer> => {
      const before: unknown = await answerOf(store.get(id));
      if (!isFile(before)) return Effect.fail(new NotFound({ id }));
      const { over = before.file.revision } = contents;
      if (over !== before.file.revision) {
        return Effect.fail(new Changed({ id }));
      }
      const after = { ...before, file };
      await answerOf(store.put(after, id));
      return Effect.succeed(fileEntry(after));
    });
  }),
  makeFolder: Effect.fnUntraced(function* (folder: string, name: string) {
    yield* addTo(entries, { folder, name });
    return folderEntry({ folder, name });
  }),
  remove: (id: string) =>
    entries
      .change(async (store) => {
        // There is always a root, which is not among them.
        if ((await answerOf(store.count(id))) === 0) {
          return Effect.fail(new NotFound({ id }));
        }
        await answerOf(store.delete(insideOf(id)));
        await answerOf(store.delete(id));
        return Effect.void;
      })
      // To remove takes no room.
      .pipe(Effect.catchTag("Full", (error) => Effect.fail(reasonOf(error)))),
});

/** The files in a database of this name, which is made when it isn't there. */
export const makeDatabase = (name: string): typeof Vfs.Service => {
  const entries = entriesIn(name);
  return Vfs.from({
    abilities: { isShared: false, isOffline: true, isGuarded: true },
    root: Root,
    ...readsOf(entries),
    ...writesOf(entries),
  });
};
