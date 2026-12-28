import type { ExportOptions } from "@shikanime-studio/images";
import type { FileEntry } from "@shikanime-studio/vfs";
import type { FnContext } from "effect/reactivity/Atom";
import type { Exported } from "../export/export-each";
import type { SyncedPlace } from "../projects/folder-store";
import type { Place } from "../projects/place";
import type { Problem, Progress, Settled } from "./drive-sync";
import type { DriveKind } from "./drives";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import { driveUsage } from "@shikanime-studio/vfs/drive";
import { Effect, Schema, Stream } from "effect";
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
import { TRANSFERT_SITE } from "../config";
import { EditsStore } from "../edits/edits-store";
import { settleEdits } from "../edits/together-atoms";
import { drawPhoto } from "../export/draw-photo";
import { exportName } from "../export/export";
import { exportedItemsAtom, showingProgress } from "../export/export-atoms";
import { exportEach } from "../export/export-each";
import { EditsEnding } from "../photos/fs";
import { galleryAtom } from "../photos/photo-atoms";
import { isSamePlace, loadSynced, saveSynced } from "../projects/folder-store";
import { isInDrive, keepStorage, kindOf } from "../projects/place";
import { editsSavedAtom, openPlaceAtom } from "../ui-atoms";
import { saveExport } from "./drive-export";
import { driveFolderFor, sendPhotos, syncEdits } from "./drive-sync";
import { DriveKindSchema, driveOf, isOffered, nearDrive } from "./drives";
import { connectGoogle, forgetGoogle, loadGoogle } from "./google-access";

/** Folders of a drive: opening them, and syncing others with them. */

// The store is the one of the edit session, since they must take turns.
const driveRuntime = runtime(EditsStore.layer);

/** Few people have a drive, so nothing is asked of it before they say so. */
const keptDriveAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "fade-drive-kind",
    schema: Schema.NullOr(DriveKindSchema),
    defaultValue: (): DriveKind | null => null,
  }),
);
/** One that is no longer offered is as good as none. */
export const connectedDriveAtom = make((get) => {
  const kind = get(keptDriveAtom);
  return kind && isOffered(kind) ? kind : null;
});
export const isDriveConnectedAtom = make(
  (get) => get(connectedDriveAtom) !== null,
);

/** Another one each time that Google gave access, for what waits for it. */
const googleAccessAtom = keepAlive(make(0));

/** While something that connects to Google is on screen. */
export const googleReadyAtom = make(Effect.ignore(loadGoogle));

/**
 * Connects a drive, or connects it again. Fails with `Denied` for who is signed
 * out of Transfert, or has no drive there.
 */
export const connectDriveAtom = fn((kind: DriveKind, get) =>
  Effect.gen(function* () {
    if (kind === "google") {
      yield* connectGoogle;
      get.set(googleAccessAtom, get(googleAccessAtom) + 1);
    } else {
      yield* driveUsage({ url: TRANSFERT_SITE });
    }
    get.set(keptDriveAtom, kind);
  }),
);

/** What is in the drive stays there. */
export const disconnectDriveAtom = fn((_: void, get) =>
  Effect.map(forgetGoogle, () => get.set(keptDriveAtom, null)),
);

/** A folder of the drive: the folders in it, and how many files it has. */
export const driveFolderListAtom = family((folder: string) =>
  make((get) =>
    Effect.gen(function* () {
      get(googleAccessAtom);
      const drive = yield* nearDrive(get(connectedDriveAtom) ?? "studio");
      const entries = yield* drive.vfs.list(folder);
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

const findSynced = Effect.fnUntraced(function* (
  synced: readonly SyncedPlace[],
  { kept }: Place,
  kind: DriveKind,
) {
  for (const one of synced.filter((one) => kindOf(one) === kind)) {
    if (yield* isSamePlace(one.kept, kept)) return one;
  }
  return undefined;
});

/** The folder of the drive for the open place; null when it has none. */
const driveFolderResultAtom = make((get) =>
  Effect.gen(function* () {
    const place = get(openPlaceAtom);
    const kind = get(connectedDriveAtom);
    if (!place || !kind) return null;
    if (isInDrive(place.kept)) {
      return { folder: place.kept.drive, kind: kindOf(place.kept) };
    }
    const found = yield* findSynced(yield* loadSynced, place, kind);
    return found ? { folder: found.folder, kind } : null;
  }).pipe(Effect.orElseSucceed(() => null)),
);
export const driveFolderAtom = make((get) =>
  getOrElse(get(driveFolderResultAtom), () => null),
);

/** Another one each time that a file was kept for the drive. */
const keptAtom = keepAlive(make(0));

/** The files that the drive does not have yet. */
export interface WaitingState {
  readonly count: number;
  /** Why the last try did not send them. */
  readonly stopped: DriveProblem | null;
}
const NothingWaits: WaitingState = { count: 0, stopped: null };
export const waitingAtom = keepAlive(make(NothingWaits));

/** Files that could not be sent are tried again after this. */
const WaitingDelay = "30 seconds";

/** The network is back, as far as the browser can tell. */
const online = Stream.suspend(() => Stream.fromEventListener(window, "online"));

/** Sends what waits for the drive, for as long as something mounts this. */
export const sendWaitingAtom = make((get) => {
  const kind = get(connectedDriveAtom);
  const { registry } = get;
  if (!kind) {
    return Effect.sync(() => registry.set(waitingAtom, NothingWaits));
  }
  if (kind === "google") get(googleAccessAtom);
  return Effect.gen(function* () {
    const { send, waiting } = yield* nearDrive(kind);
    for (;;) {
      const kept = registry.get(keptAtom);
      const stopped = yield* send.pipe(
        Effect.as(null),
        Effect.catch((error) => Effect.succeed(error)),
      );
      const files = yield* Effect.orElseSucceed(waiting, () => []);
      registry.set(waitingAtom, { count: files.length, stopped });
      const another = toStream(registry, keptAtom).pipe(
        Stream.filter((count) => count !== kept),
        Stream.runHead,
      );
      yield* files.length === 0
        ? another
        : Effect.raceAllFirst([
            another,
            Stream.runHead(online),
            Effect.sleep(WaitingDelay),
          ]);
    }
  });
});

/** Reasons that the next photo would meet as well. */
const StopsAll: ReadonlySet<string> = new Set([
  "Denied",
  "Full",
  "Unavailable",
]);

/** What became of an export, and whether the drive has all of it yet. */
export interface DriveExport extends Exported {
  readonly isWaiting: boolean;
}

/**
 * Exports the chosen photos to the drive. They are kept in the browser before
 * they are sent, so a drive that does not answer is no failure.
 */
export const exportToDriveAtom = driveRuntime.fn(
  (options: ExportOptions, get) =>
    Effect.gen(function* () {
      const items = get(exportedItemsAtom);
      const connected = get(connectedDriveAtom);
      const beside = get(driveFolderAtom);
      const kind = beside?.kind ?? connected;
      if (items.length === 0 || !kind) return null;
      yield* settleEdits(get.registry);
      // Firefox asks the user, and an export does not wait for the answer.
      yield* Effect.forkDetach(keepStorage);
      const { vfs, send, waiting } = yield* nearDrive(kind);
      const folder = beside?.folder ?? null;
      const kept: FileEntry[] = [];
      const { failed } = yield* showingProgress(get.registry, (onProgress) =>
        exportEach(
          items,
          Effect.fnUntraced(function* (item) {
            const file = yield* drawPhoto(get.registry, item, options);
            const name = exportName(item.name, options.type);
            const saved = yield* saveExport(vfs, folder, name, file);
            kept.push(saved);
            // It can be on its way while the next one is drawn.
            get.set(keptAtom, get(keptAtom) + 1);
            return saved.name;
          }),
          { onProgress, stops: ({ _tag }) => StopsAll.has(_tag) },
        ),
      );
      yield* Effect.ignore(send);
      const left = yield* Effect.orElseSucceed(waiting, () => []);
      const isWaiting = left.some(({ id }) =>
        kept.some((one) => one.id === id),
      );
      // Another device may have taken a name in the meantime.
      const saved = yield* Effect.forEach(kept, ({ id, name }) =>
        kept.length > 1
          ? Effect.succeed(name)
          : Effect.map(
              Effect.orElseSucceed(vfs.stat(id), () => ({ name })),
              (entry) => entry.name,
            ),
      );
      return { saved, failed, isWaiting } satisfies DriveExport;
    }),
);

/** Starts or stops syncing the open place. What is in the drive stays there. */
export const setSyncAtom = driveRuntime.fn(
  Effect.fnUntraced(function* (isOn: boolean, get: FnContext) {
    const place = get(openPlaceAtom);
    const kind = get(connectedDriveAtom);
    if (!place || !kind) return;
    const synced = yield* loadSynced;
    const before = yield* findSynced(synced, place, kind);
    const others = synced.filter((one) => one !== before);
    if (isOn) {
      const used = new Set(others.map(({ folder }) => folder));
      const drive = yield* driveOf(kind);
      const folder = yield* driveFolderFor(drive, place.name, used);
      yield* saveSynced([...others, { kept: place.kept, folder, kind }]);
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
  const there = get(driveFolderAtom);
  // Google gives access for an hour. With a new one, begin at once.
  if (there?.kind === "google") get(googleAccessAtom);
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
  if (!place || !there) return forget;

  return Effect.gen(function* () {
    yield* forget;
    const { folder } = there;
    const drive = yield* driveOf(there.kind);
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
