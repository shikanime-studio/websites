import type { ExportOptions } from "@shikanime-studio/images";
import type { FnContext } from "effect/reactivity/Atom";
import type { Problem, Progress, Settled } from "./drive-sync";
import type { SyncedPlace } from "./folder-store";
import type { DriveFolder, Place } from "./place";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import { Vfs } from "@shikanime-studio/vfs";
import { driveUsage, layerDrive } from "@shikanime-studio/vfs/drive";
import { Effect, Layer, Schema, Stream } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import {
  family,
  fn,
  keepAlive,
  kvs,
  make,
  runtime,
} from "effect/reactivity/Atom";
import { toStream } from "effect/reactivity/AtomRegistry";
import { TRANSFERT_SITE } from "./config";
import { saveExport } from "./drive-export";
import { driveFolderFor, sendPhotos, syncEdits } from "./drive-sync";
import { overlaysAtom } from "./edits-atoms";
import { EditsStore } from "./edits-store";
import { exportName } from "./export";
import { isSamePlace, loadSynced, saveSynced } from "./folder-store";
import { EditsEnding } from "./fs";
import { selectedDrawingAtom, selectedItemAtom } from "./gallery-atoms";
import { galleryAtom } from "./photo-atoms";
import { isInDrive, openDrivePlace } from "./place";
import { editsSavedAtom, openPlaceAtom, selectedNameAtom } from "./ui-atoms";

/** Folders of the studio's drive: opening them, and syncing others with them. */

const driveRuntime = runtime(
  // The store is the one of the edit session, since they must take turns.
  Layer.mergeAll(layerDrive({ url: TRANSFERT_SITE }), EditsStore.layer),
);

/** Few people have a drive, so nothing is asked of it before they say so. */
export const isDriveConnectedAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "fade-drive",
    schema: Schema.Boolean,
    defaultValue: () => false,
  }),
);

/** Fails with `Denied` for who is signed out, or has no drive. */
export const connectDriveAtom = driveRuntime.fn((_: void, get) =>
  Effect.gen(function* () {
    yield* driveUsage({ url: TRANSFERT_SITE });
    get.set(isDriveConnectedAtom, true);
  }),
);

/** A folder of the drive: the folders in it, and how many files it has. */
export const driveFolderListAtom = family((folder: string) =>
  driveRuntime.atom(
    Effect.gen(function* () {
      const entries = yield* (yield* Vfs).list(folder);
      const files = entries.filter(
        ({ kind, name }) => kind === "file" && !name.endsWith(EditsEnding),
      );
      return {
        folders: entries
          .filter(({ kind }) => kind === "folder")
          .sort((a, b) => a.name.localeCompare(b.name)),
        count: files.length,
      };
    }),
  ),
);

/** Opens a folder of the drive in place of what is open. */
export const openDriveFolderAtom = fn((folder: DriveFolder, get) =>
  Effect.map(openDrivePlace(folder), (place) => {
    get.set(selectedNameAtom, null);
    get.set(openPlaceAtom, place);
  }),
);

const findSynced = Effect.fnUntraced(function* (
  synced: readonly SyncedPlace[],
  { kept }: Place,
) {
  for (const one of synced) {
    if (yield* isSamePlace(one.kept, kept)) return one;
  }
  return undefined;
});

/** The folder of the drive for the open place; null when it has none. */
const driveFolderResultAtom = make((get) =>
  Effect.gen(function* () {
    const place = get(openPlaceAtom);
    if (!place || !get(isDriveConnectedAtom)) return null;
    if (isInDrive(place.kept)) return place.kept.drive;
    const found = yield* findSynced(yield* loadSynced, place);
    return found?.folder ?? null;
  }).pipe(Effect.orElseSucceed(() => null)),
);
export const driveFolderAtom = make((get) =>
  getOrElse(get(driveFolderResultAtom), () => null),
);

/** Exports the photo on screen to the drive. Answers with its new name. */
export const exportToDriveAtom = driveRuntime.fn(
  (options: ExportOptions, get) =>
    Effect.gen(function* () {
      const item = get(selectedItemAtom);
      const photo = get(selectedDrawingAtom);
      if (!item || !photo) return null;
      const folder = get(driveFolderAtom);
      const file = yield* photo.export(get(overlaysAtom), options);
      const name = exportName(item.name, options.type);
      return yield* saveExport(yield* Vfs, folder, name, file);
    }),
);

/** Starts or stops syncing the open place. What is in the drive stays there. */
export const setSyncAtom = driveRuntime.fn(
  Effect.fnUntraced(function* (isOn: boolean, get: FnContext) {
    const place = get(openPlaceAtom);
    if (!place) return;
    const synced = yield* loadSynced;
    const before = yield* findSynced(synced, place);
    const others = synced.filter((one) => one !== before);
    if (isOn) {
      const used = new Set(others.map(({ folder }) => folder));
      const folder = yield* driveFolderFor(yield* Vfs, place.name, used);
      yield* saveSynced([...others, { kept: place.kept, folder }]);
    } else {
      yield* saveSynced(others);
    }
    get.refresh(driveFolderResultAtom);
  }),
);

export type DriveProblem = Problem["error"];

/** What came of the last round. */
interface Round {
  /** Single photos that it could not do. */
  readonly problems: readonly Problem[];
  /** Why nothing got through at all. */
  readonly stopped: DriveProblem | null;
}

export interface SyncState {
  readonly photos: Round & {
    /** How many are on their way, until all of them are there. */
    readonly sending: Progress | null;
    /** Those with the name of another photo in the drive. */
    readonly strangers: readonly string[];
  };
  readonly edits: Round & {
    /** Whether both sides were the same at least once. */
    readonly isSynced: boolean;
  };
}

const NotYet: SyncState = {
  photos: { problems: [], stopped: null, sending: null, strangers: [] },
  edits: { problems: [], stopped: null, isSynced: false },
};

export const syncStateAtom = keepAlive(make(NotYet));

/** For what other devices did, since the drive does not call. */
const RoundDelay = "30 seconds";
/** Several edits in a row are sent together. */
const RestDelay = "1 second";
/** Photos that could not be sent are large, or have no room. */
const RetryDelay = "1 minute";

/** Syncs the open place for as long as something mounts this. */
export const syncAtom = driveRuntime.atom((get) => {
  const place = get(openPlaceAtom);
  const folder = get(driveFolderAtom);
  const { registry } = get;
  const change = <K extends keyof SyncState>(
    what: K,
    part: Partial<SyncState[K]>,
  ) =>
    Effect.sync(() =>
      registry.update(syncStateAtom, (state) => ({
        ...state,
        [what]: { ...state[what], ...part },
      })),
    );
  const forget = Effect.sync(() => registry.set(syncStateAtom, NotYet));
  if (!place || folder === null) return forget;

  return Effect.gen(function* () {
    yield* forget;
    const drive = yield* Vfs;
    const photos = yield* get.result(galleryAtom(place));
    const pair = { drive, folder, photos };
    const settled: Settled = new Map();

    const syncAll = Effect.gen(function* () {
      const saved = registry.get(editsSavedAtom);
      yield* syncEdits(pair, settled, registry).pipe(
        Effect.flatMap((problems) =>
          change("edits", { problems, stopped: null, isSynced: true }),
        ),
        Effect.catch((stopped) => change("edits", { stopped })),
      );
      const savedAgain = toStream(registry, editsSavedAtom).pipe(
        Stream.filter((count) => count !== saved),
        Stream.debounce(RestDelay),
        Stream.runHead,
      );
      yield* Effect.raceFirst(Effect.sleep(RoundDelay), savedAgain);
    }).pipe(Effect.forever);

    /** Answers whether all of them are there. */
    const sendAll = sendPhotos(pair, (sending) =>
      change("photos", { sending }),
    ).pipe(
      Effect.flatMap(({ problems, strangers }) =>
        Effect.as(
          change("photos", { problems, strangers, stopped: null }),
          problems.length === 0,
        ),
      ),
      Effect.catch((stopped) =>
        Effect.as(change("photos", { stopped }), false),
      ),
      Effect.tap(change("photos", { sending: null })),
    );
    const sendUntilDone = Effect.gen(function* () {
      while (!(yield* sendAll)) yield* Effect.sleep(RetryDelay);
    });
    // What is open from the drive is there, or someone removed it since.
    const toDo = isInDrive(place.kept) ? [syncAll] : [syncAll, sendUntilDone];
    yield* Effect.all(toDo, { concurrency: "unbounded" });
  });
});
