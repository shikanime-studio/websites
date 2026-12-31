import type { ExportOptions } from "@shikanime-studio/images";
import type { FileEntry } from "@shikanime-studio/vfs";
import type { FnContext } from "effect/reactivity/Atom";
import type { Exported } from "../export/export-each";
import type { SyncedPlace } from "../projects/folder-store";
import type { DriveFolder, Place } from "../projects/place";
import type { Problem, Progress, Settled } from "./drive-sync";
import type { Drive } from "./drives";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import { Effect, Fiber, Schema, Stream } from "effect";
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
import { EditsStore } from "../edits/edits-store";
import { settleEdits } from "../edits/together-atoms";
import { exportName } from "../export/export";
import {
  exportedItemsAtom,
  exportPatternAtom,
  showingProgress,
} from "../export/export-atoms";
import { exportEach } from "../export/export-each";
import { exportOne } from "../export/exporting";
import { EditsEnding } from "../photos/fs";
import { galleryAtom } from "../photos/photo-atoms";
import { drivesAtom } from "../plugins/plugin-atoms";
import { isSamePlace, loadSynced, saveSynced } from "../projects/folder-store";
import { driveOf, isInDrive, keepStorage, kindOf } from "../projects/place";
import { editsSavedAtom, openPlaceAtom } from "../ui-atoms";
import { saveExport, stopsAll } from "./drive-export";
import { keptOwner } from "./drive-owner";
import { driveFolderFor, sendPhotos, syncEdits } from "./drive-sync";
import { findDrive, nearDrive } from "./drives";

/** Folders of a drive: opening them, and syncing others with them. */

// The store is the one of the edit session, since they must take turns.
const driveRuntime = runtime(EditsStore.layer);

/** Few people have a drive, so nothing is asked of it before they say so. */
const keptDriveAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "fade-drive-kind",
    schema: Schema.NullOr(Schema.String),
    defaultValue: () => null,
  }),
);
/** One that is no longer there is as good as none. */
export const connectedDriveAtom = make((get) =>
  findDrive(get(drivesAtom), get(keptDriveAtom)),
);
export const isDriveConnectedAtom = make(
  (get) => get(connectedDriveAtom) !== null,
);

/** Another one each time that a drive gave access, for what waits for it. */
export const accessAtom = keepAlive(make(0));

/** While something that connects to the drive is on screen. */
export const prepareDriveAtom = family((drive: Drive) => make(drive.prepare));

/**
 * Connects a drive, or connects it again. Fails for who said no, is
 * signed out or has no drive there. It goes on when its button is gone: they may
 * be in another window for it, or on another page of Fade.
 */
const connect = (drive: Drive, registry: FnContext["registry"]) =>
  Effect.gen(function* () {
    yield* drive.connect;
    registry.update(accessAtom, (count) => count + 1);
    registry.set(keptDriveAtom, drive.id);
  }).pipe(
    Effect.forkDetach({ startImmediately: true }),
    Effect.flatMap(Fiber.join),
  );

export const connectDriveAtom = fn((drive: Drive, { registry }) =>
  connect(drive, registry),
);

/** What is in the drive stays there. */
export const disconnectDriveAtom = fn((_: void, get) =>
  Effect.gen(function* () {
    yield* get(connectedDriveAtom)?.disconnect ?? Effect.void;
    get.set(keptDriveAtom, null);
  }),
);

/** A folder of a drive: the folders in it, and how many files it has. */
export const driveFolderListAtom = family(
  (of: Pick<DriveFolder, "kind" | "shared"> & { readonly folder: string }) =>
    make((get) =>
      Effect.gen(function* () {
        get(accessAtom);
        const drive = driveOf(get(drivesAtom), of);
        if (!drive) return { folders: [], count: 0 };
        const { vfs } = yield* nearDrive(drive);
        const entries = yield* vfs.list(of.folder);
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
  drive: Drive,
) {
  for (const one of synced.filter((one) => kindOf(one) === drive.id)) {
    if (yield* isSamePlace(one.kept, kept)) return one;
  }
  return undefined;
});

/** The folder of the drive for the open place; null when it has none. */
const driveFolderResultAtom = make((get) =>
  Effect.gen(function* () {
    const place = get(openPlaceAtom);
    const connected = get(connectedDriveAtom);
    if (!place || !connected) return null;
    if (isInDrive(place.kept)) {
      const drive = findDrive(get(drivesAtom), kindOf(place.kept));
      return drive && { folder: place.kept.drive, drive };
    }
    const found = yield* findSynced(yield* loadSynced, place, connected);
    return found ? { folder: found.folder, drive: connected } : null;
  }).pipe(Effect.orElseSucceed(() => null)),
);
export const driveFolderAtom = make((get) =>
  getOrElse(get(driveFolderResultAtom), () => null),
);

/**
 * The drive that an export goes to: that of the folder which is open, or the
 * one that is connected, or else the first that can be.
 */
export const exportDriveAtom = make((get): Drive | null => {
  const isOffered = ({ isFormer }: Drive) => isFormer !== true;
  const connected = get(connectedDriveAtom);
  return (
    get(driveFolderAtom)?.drive ??
    (connected && isOffered(connected)
      ? connected
      : (get(drivesAtom).find(isOffered) ?? null))
  );
});

/** Another one each time that a file was kept for the drive. */
const keptAtom = keepAlive(make(0));

/** The files that the drive does not have yet. */
export interface WaitingState {
  readonly count: number;
  /** Why the last try did not send them, and which drive that was. */
  readonly stopped: DriveProblem | null;
  readonly by: Drive | null;
}
const NothingWaits: WaitingState = { count: 0, stopped: null, by: null };

/** Those of each drive. */
const waitingOfAtom = family((_: Drive) => keepAlive(make(NothingWaits)));

/**
 * The drives that files can wait for: the connected one, and one that was
 * connected before Fade had another.
 */
const waitedForAtom = make((get) => {
  const connected = get(connectedDriveAtom);
  return get(drivesAtom).filter(
    (drive) =>
      drive === connected ||
      (drive.isFormer === true && keptOwner(drive.id) !== null),
  );
});

export const waitingAtom = make((get): WaitingState => {
  const all = get(waitedForAtom).map((drive) => get(waitingOfAtom(drive)));
  const stopped = all.find(({ count, stopped }) => count > 0 && stopped);
  return {
    count: all.reduce((sum, { count }) => sum + count, 0),
    stopped: stopped?.stopped ?? null,
    by: stopped?.by ?? null,
  };
});

/** Files that could not be sent are tried again after this. */
const WaitingDelay = "30 seconds";

/** The network is back, as far as the browser can tell. */
const online = Stream.suspend(() => Stream.fromEventListener(window, "online"));

/** Sends what waits for one drive, for as long as it runs. */
const sendTo = Effect.fnUntraced(function* (
  drive: Drive,
  registry: FnContext["registry"],
) {
  const { send, waiting } = yield* nearDrive(drive);
  for (;;) {
    const kept = registry.get(keptAtom);
    const stopped = yield* send.pipe(
      Effect.as(null),
      Effect.catch((error) => Effect.succeed(error)),
    );
    const all = yield* Effect.orElseSucceed(waiting, () => []);
    const files = all.filter(({ kind }) => kind === "file");
    registry.set(waitingOfAtom(drive), {
      ...{ count: files.length, stopped, by: drive },
    });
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

/** Sends what waits for the drives, for as long as something mounts this. */
export const sendWaitingAtom = make((get) => {
  const drives = get(waitedForAtom);
  const { registry } = get;
  if (drives.some(({ isRenewed }) => isRenewed)) get(accessAtom);
  return Effect.forEach(drives, (drive) => sendTo(drive, registry), {
    concurrency: "unbounded",
    discard: true,
  });
});

/** What became of an export, and whether the drive has all of it yet. */
export interface DriveExport extends Exported {
  readonly isWaiting: boolean;
}

/**
 * Exports the chosen photos to a drive, which is connected first where it is
 * not. They are kept in the browser before they are sent, so a drive that does
 * not answer is no failure.
 */
export const exportToDriveAtom = driveRuntime.fn(
  (options: ExportOptions, get) =>
    Effect.gen(function* () {
      const items = get(exportedItemsAtom);
      const beside = get(driveFolderAtom);
      const drive = get(exportDriveAtom);
      if (items.length === 0 || !drive) return null;
      if (!beside && drive !== get(connectedDriveAtom)) {
        yield* connect(drive, get.registry);
      }
      const pattern = get(exportPatternAtom);
      yield* settleEdits(get.registry);
      // Firefox asks the user, and an export does not wait for the answer.
      yield* Effect.forkDetach(keepStorage);
      const { vfs, send, waiting } = yield* nearDrive(drive);
      const folder = beside?.folder ?? null;
      const kept: FileEntry[] = [];
      const { failed } = yield* showingProgress(get.registry, (onProgress) =>
        exportEach(
          items,
          (item, number) =>
            exportOne(
              get.registry,
              item,
              Effect.fnUntraced(function* (draw) {
                const file = yield* draw(options);
                const name = exportName(item.name, options.type, {
                  ...{ pattern, number, of: items.length },
                });
                const saved = yield* saveExport(vfs, folder, name, file);
                kept.push(saved);
                // It can be on its way while the next one is drawn.
                get.set(keptAtom, get(keptAtom) + 1);
                return saved.name;
              }),
            ),
          { onProgress, stops: stopsAll },
        ),
      );
      yield* Effect.ignore(send, { log: true });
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
    const drive = get(connectedDriveAtom);
    if (!place || !drive) return;
    const synced = yield* loadSynced;
    const before = yield* findSynced(synced, place, drive);
    const others = synced.filter((one) => one !== before);
    if (isOn) {
      const used = new Set(others.map(({ folder }) => folder));
      const files = yield* drive.files;
      const folder = yield* driveFolderFor(files, place.name, used);
      const one = { kept: place.kept, folder, kind: drive.id };
      yield* saveSynced([...others, one]);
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
  // Some give access for an hour. With a new one, begin at once.
  if (there?.drive.isRenewed) get(accessAtom);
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
    const drive = yield* there.drive.files;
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
