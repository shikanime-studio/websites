import type { DatabaseFailed } from "../database";
import type { DriveKind } from "../drive/drives";
import type { KeptPlace, Place } from "./place";
import { Effect, Option } from "effect";
import { makeDatabase } from "../database";
import { isOffered } from "../drive/drives";
import {
  folderPlace,
  isInDrive,
  isProject,
  kindOf,
  openBrowserPlace,
  openDrivePlace,
} from "./place";
import { foldersOf, isProjectPlace, openProjectPlace } from "./project-place";
import { loadProject } from "./projects-store";

/**
 * What was open last, so that a refresh does not close it.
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

const { ask } = makeDatabase("fade-folder", ["handles"]);
const Key = "last";

/** Without a way to ask, a folder that was kept can simply be read. */
const permissionOf = (
  handle: FileSystemDirectoryHandle,
  how: keyof WithPermission,
): Effect.Effect<boolean> =>
  Effect.tryPromise(
    async () =>
      (await (handle as WithPermission)[how]?.({ mode: "read" })) ?? "granted",
  ).pipe(
    Effect.map((state) => state === "granted"),
    Effect.orElseSucceed(() => false),
  );

/**
 * Whether some of a place can be read, after asking one by one for what the
 * browser wants to ask about.
 */
const isReadable = Effect.fnUntraced(function* (
  place: Place,
  how: keyof WithPermission,
) {
  const folders = foldersOf(place);
  const answers = yield* Effect.forEach(folders, (one) =>
    permissionOf(one, how),
  );
  // Photos of the drive or in the browser need no permission.
  const hasOthers =
    isProjectPlace(place) && place.project.sources.length > folders.length;
  return folders.length === 0 || hasOthers || answers.includes(true);
});

const placeOf = Effect.fnUntraced(function* (kept: KeptPlace) {
  if (kept === "browser") return yield* openBrowserPlace;
  if (isProject(kept)) {
    const project = Option.getOrNull(yield* loadProject(kept.project));
    return project && (yield* openProjectPlace(project));
  }
  if (!isInDrive(kept)) return folderPlace(kept);
  return isOffered(kindOf(kept)) ? yield* openDrivePlace(kept) : null;
});

/** None when nothing was open, or when this browser cannot keep it. */
export const loadFolder: Effect.Effect<RememberedFolder | null> = Effect.gen(
  function* () {
    if (typeof indexedDB === "undefined") return null;
    const kept = yield* ask<KeptPlace | undefined>(
      "handles",
      "readonly",
      (store) => store.get(Key),
    );
    const place = kept ? yield* placeOf(kept) : null;
    if (!place) return null;
    return { place, isAllowed: yield* isReadable(place, "queryPermission") };
  },
).pipe(
  Effect.tapError((error) =>
    Effect.logWarning("Could not find what was open last:", error),
  ),
  Effect.orElseSucceed(() => null),
);

/** Not being able to keep it is no reason to stop anyone. */
export const saveFolder = (place: Place | null): Effect.Effect<void> =>
  (place
    ? Effect.asVoid(
        ask("handles", "readwrite", (store) => store.put(place.kept, Key)),
      )
    : ask("handles", "readwrite", (store) => store.delete(Key))
  ).pipe(
    Effect.catch((error) =>
      Effect.logWarning("What is open closes with the page:", error),
    ),
  );

/**
 * Ask to read folders again, and answer whether there is something to show. Run
 * it in the click, or the browser refuses.
 */
export const askForFolder = (place: Place): Effect.Effect<boolean> =>
  isReadable(place, "requestPermission");

/** A place on this device that is kept the same as a folder of the drive. */
export interface SyncedPlace {
  readonly kept: KeptPlace;
  /** The id of the folder in the drive. */
  readonly folder: string;
  /** Which drive. The studio's, where nothing is said. */
  readonly kind?: DriveKind;
}

const SyncedKey = "synced";

export const loadSynced: Effect.Effect<readonly SyncedPlace[], DatabaseFailed> =
  Effect.map(
    ask<readonly SyncedPlace[] | undefined>("handles", "readonly", (store) =>
      store.get(SyncedKey),
    ),
    (synced) => synced ?? [],
  );

export const saveSynced = (synced: readonly SyncedPlace[]) =>
  ask("handles", "readwrite", (store) => store.put(synced, SyncedKey));

const isHandle = (kept: KeptPlace): kept is FileSystemDirectoryHandle =>
  kept instanceof FileSystemDirectoryHandle;

/** Two handles of one folder are not the same object, nor is a name enough. */
export const isSamePlace = (
  one: KeptPlace,
  other: KeptPlace,
): Effect.Effect<boolean> => {
  if (isHandle(one) && isHandle(other)) {
    return Effect.promise(() => one.isSameEntry(other));
  }
  if (one === "browser" || other === "browser") {
    return Effect.succeed(one === other);
  }
  if (isHandle(one) || isHandle(other)) return Effect.succeed(false);
  return Effect.succeed(
    isProject(one)
      ? isProject(other) && one.project === other.project
      : isInDrive(other) &&
          one.drive === other.drive &&
          kindOf(one) === kindOf(other),
  );
};
