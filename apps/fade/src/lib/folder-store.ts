/* eslint-disable unicorn/throw-new-error -- this declares a class, nothing is thrown */
import type { DriveKind } from "./drives";
import type { KeptPlace, Place } from "./place";
import { Effect, Schema } from "effect";
import { isOffered } from "./drives";
import {
  folderPlace,
  isInDrive,
  kindOf,
  openBrowserPlace,
  openDrivePlace,
} from "./place";

/**
 * The folder that was open last, so that a refresh does not close it.
 *
 * Only IndexedDB can keep a handle. What a handle does not keep for sure is
 * the permission to read it: the browser may want to ask again, and lets us
 * ask only in a click.
 */

/** Chromium's part of the handles, which TypeScript does not know. */
interface WithPermission {
  queryPermission?: (how: { mode: "read" }) => Promise<PermissionState>;
  requestPermission?: (how: { mode: "read" }) => Promise<PermissionState>;
}

export interface RememberedFolder {
  readonly place: Place;
  /** Whether it can be read without asking. */
  readonly isAllowed: boolean;
}

export class FolderStoreFailed extends Schema.TaggedError<FolderStoreFailed>()(
  "FolderStoreFailed",
  { cause: Schema.Defect() },
) {}

const Database = "fade-folder";
const Store = "handles";
const Key = "last";

const answerOf = <A>(request: IDBRequest<A>): Promise<A> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const openDatabase = Effect.acquireRelease(
  Effect.tryPromise({
    try: () => {
      const request = indexedDB.open(Database, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore(Store);
      };
      return answerOf(request);
    },
    catch: (cause) => new FolderStoreFailed({ cause }),
  }),
  (database) => Effect.sync(() => database.close()),
);

const withStore = <A>(
  mode: IDBTransactionMode,
  ask: (store: IDBObjectStore) => IDBRequest<A>,
) =>
  Effect.flatMap(openDatabase, (database) =>
    Effect.tryPromise({
      try: () =>
        answerOf(ask(database.transaction(Store, mode).objectStore(Store))),
      catch: (cause) => new FolderStoreFailed({ cause }),
    }),
  ).pipe(Effect.scoped);

/** Without a way to ask, a folder that was kept can simply be read. */
const permissionOf = (
  handle: FileSystemDirectoryHandle,
  how: keyof WithPermission,
) =>
  Effect.tryPromise({
    try: async () =>
      (await (handle as WithPermission)[how]?.({ mode: "read" })) ?? "granted",
    catch: (cause) => new FolderStoreFailed({ cause }),
  }).pipe(Effect.map((state) => state === "granted"));

/** None when nothing was open, or when this browser cannot keep it. */
export const loadFolder: Effect.Effect<RememberedFolder | null> = Effect.gen(
  function* () {
    if (typeof indexedDB === "undefined") return null;
    const kept = yield* withStore<KeptPlace | undefined>("readonly", (store) =>
      store.get(Key),
    );
    if (!kept) return null;
    if (kept === "browser") {
      return { place: yield* openBrowserPlace, isAllowed: true };
    }
    if (isInDrive(kept)) {
      if (!isOffered(kindOf(kept))) return null;
      return { place: yield* openDrivePlace(kept), isAllowed: true };
    }
    return {
      place: folderPlace(kept),
      isAllowed: yield* permissionOf(kept, "queryPermission"),
    };
  },
).pipe(
  Effect.tapError((error) =>
    Effect.logWarning("Could not find the last folder:", error),
  ),
  Effect.orElseSucceed(() => null),
);

/** Not being able to keep it is no reason to stop anyone. */
export const saveFolder = ({ kept }: Place): Effect.Effect<void> =>
  withStore("readwrite", (store) => store.put(kept, Key)).pipe(
    Effect.asVoid,
    Effect.catch((error) =>
      Effect.logWarning("This folder closes with the page:", error),
    ),
  );

/** Ask to read a folder again. Run it in the click, or the browser refuses. */
export const askForFolder = ({ kept }: Place): Effect.Effect<boolean> =>
  kept === "browser" || isInDrive(kept)
    ? Effect.succeed(true)
    : permissionOf(kept, "requestPermission").pipe(
        Effect.orElseSucceed(() => false),
      );

/** A place on this device that is kept the same as a folder of the drive. */
export interface SyncedPlace {
  readonly kept: KeptPlace;
  /** The id of the folder in the drive. */
  readonly folder: string;
  /** Which drive. The studio's, where nothing is said. */
  readonly kind?: DriveKind;
}

const SyncedKey = "synced";

export const loadSynced: Effect.Effect<
  readonly SyncedPlace[],
  FolderStoreFailed
> = Effect.map(
  withStore<readonly SyncedPlace[] | undefined>("readonly", (store) =>
    store.get(SyncedKey),
  ),
  (synced) => synced ?? [],
);

export const saveSynced = (synced: readonly SyncedPlace[]) =>
  withStore("readwrite", (store) => store.put(synced, SyncedKey));

/** Two handles of one folder are not the same object, nor is a name enough. */
export const isSamePlace = (
  one: KeptPlace,
  other: KeptPlace,
): Effect.Effect<boolean> =>
  one instanceof FileSystemDirectoryHandle &&
  other instanceof FileSystemDirectoryHandle
    ? Effect.promise(() => one.isSameEntry(other))
    : Effect.succeed(one === "browser" && other === "browser");
