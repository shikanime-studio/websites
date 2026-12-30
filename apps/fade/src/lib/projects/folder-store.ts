import type { DatabaseFailed } from "../database";
import type { Drives } from "../drive/drives";
import type { KeptPlace, Place } from "./place";
import { readEach } from "@shikanime-studio/foundation/read-each";
import { Effect, Option, Schema } from "effect";
import { makeDatabase } from "../database";
import {
  folderPlace,
  isInDrive,
  isProject,
  KeptPlaceSchema,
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
  readonly queryPermission?: Ask;
  readonly requestPermission?: Ask;
}
type Mode = "read" | "readwrite";
type Ask = (how: { readonly mode: Mode }) => Promise<PermissionState>;

declare global {
  interface FileSystemHandle extends WithPermission {}
}

export interface RememberedFolder {
  readonly place: Place;
  /** Whether it can be read without asking. */
  readonly isAllowed: boolean;
}

const { ask } = makeDatabase("fade-folder", ["handles"]);
const Key = "last";
const isKeptPlace = Schema.is(KeptPlaceSchema);

/** Without a way to ask, a folder that was kept can simply be read. */
export const permissionOf = (
  handle: FileSystemDirectoryHandle,
  how: keyof WithPermission,
  mode: Mode = "read",
): Effect.Effect<boolean> =>
  Effect.tryPromise(
    async () => (await handle[how]?.({ mode })) ?? "granted",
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
  return yield* openDrivePlace(kept);
});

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
 * The project that is asked for, or what was open last. None when nothing was,
 * when the project is gone, or when this browser cannot keep it.
 */
export const loadFolder = (
  project: string | undefined,
): Effect.Effect<RememberedFolder | null, never, Drives> =>
  Effect.gen(function* () {
    if (typeof indexedDB === "undefined") return null;
    const kept: unknown =
      project === undefined
        ? yield* ask("handles", "readonly", (store) => store.get(Key))
        : { project };
    const place = isKeptPlace(kept) ? yield* placeOf(kept) : null;
    if (!place) return null;
    if (project !== undefined) yield* saveFolder(place);
    return { place, isAllowed: yield* isReadable(place, "queryPermission") };
  }).pipe(
    Effect.tapError((error) =>
      Effect.logWarning("Could not find what was open last:", error),
    ),
    Effect.orElseSucceed(() => null),
  );

/**
 * Ask to read folders again, and answer whether there is something to show. Run
 * it in the click, or the browser refuses.
 */
export const askForFolder = (place: Place): Effect.Effect<boolean> =>
  isReadable(place, "requestPermission");

/** A place on this device that is kept the same as a folder of the drive. */
const SyncedPlaceSchema = Schema.Struct({
  kept: KeptPlaceSchema,
  /** The id of the folder in the drive. */
  folder: Schema.String,
  /** The id of the drive. The studio's, where nothing is said. */
  kind: Schema.optional(Schema.String),
});
export type SyncedPlace = typeof SyncedPlaceSchema.Type;
const readSynced = readEach(SyncedPlaceSchema);

const SyncedKey = "synced";

export const loadSynced: Effect.Effect<readonly SyncedPlace[], DatabaseFailed> =
  Effect.map(
    ask("handles", "readonly", (store) => store.get(SyncedKey)),
    readSynced,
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
          one.shared === other.shared &&
          kindOf(one) === kindOf(other),
  );
};
