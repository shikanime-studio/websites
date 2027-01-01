import type { ExportOptions } from "@shikanime-studio/images";
import type { FileEntry, ReadError, WriteError } from "@shikanime-studio/vfs";
import type { FnContext } from "effect/reactivity/Atom";
import type { Exported } from "../export/export-each";
import type { DriveFolder } from "../projects/place";
import type { Drive } from "./drives";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import { Effect, Fiber, Schema, Stream } from "effect";
import {
  family,
  fn,
  keepAlive,
  kvs,
  make,
  runtime,
} from "effect/reactivity/Atom";
import { toStream } from "effect/reactivity/AtomRegistry";
import { PAGE_POLICY } from "../config";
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
import { drivesAtom } from "../plugins/plugin-atoms";
import { driveOf, keepStorage } from "../projects/place";
import { saveExport } from "./drive-export";
import { BoitesDrive, findDrive, nearDrive } from "./drives";
import { stopsAll } from "./folders";

/** Folders of a drive, and exports that go there. */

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
/** Where the boxes of projects are. */
export const boitesAtom = make((get) =>
  findDrive(get(drivesAtom), BoitesDrive),
);
export const isDriveConnectedAtom = make(
  (get) => get(connectedDriveAtom) !== null,
);

/** Another one each time that a drive gave access, for what waits for it. */
export const accessAtom = keepAlive(make(0));

/** While something that connects to the drive is on screen. */
export const prepareDriveAtom = family((drive: Drive) => make(drive.prepare));
export const prepareBoitesAtom = make((get) => {
  const boites = get(boitesAtom);
  if (boites) get(prepareDriveAtom(boites));
});

/**
 * Lets Fade in there, and then does the rest. Fails for who said no, is signed
 * out or has no drive there. It goes on when its button is gone: they may be in
 * another window for it, or on another page of Fade.
 */
export const enterDrive = (
  drive: Drive,
  registry: FnContext["registry"],
  then: Effect.Effect<void> = Effect.void,
) =>
  Effect.gen(function* () {
    yield* drive.connect;
    registry.update(accessAtom, (count) => count + 1);
    yield* then;
  }).pipe(
    Effect.forkDetach({ startImmediately: true }),
    Effect.flatMap(Fiber.join),
  );

/** Nothing else goes there for it than what they asked for. */
export const enterDriveAtom = fn((drive: Drive, { registry }) =>
  enterDrive(drive, registry),
);

/** Connects a drive, or connects it again, for the exports and the settings. */
export const connectDrive = (drive: Drive, registry: FnContext["registry"]) =>
  enterDrive(
    drive,
    registry,
    Effect.sync(() => registry.set(keptDriveAtom, drive.id)),
  );

export const connectDriveAtom = fn((drive: Drive, { registry }) =>
  connectDrive(drive, registry),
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

/**
 * The drive that an export goes to: the one that is connected, or else the
 * first that can be.
 */
export const exportDriveAtom = make((get): Drive | null => {
  return get(connectedDriveAtom) ?? get(drivesAtom)[0] ?? null;
});

/** Another one each time that a file was kept for the drive. */
const keptAtom = keepAlive(make(0));

/** The files that the drive does not have yet. */
export interface WaitingState {
  readonly count: number;
  /** Why the last try did not send them, and which drive that was. */
  readonly stopped: ReadError | WriteError | null;
  readonly by: Drive | null;
}
const NothingWaits: WaitingState = { count: 0, stopped: null, by: null };

/** Those of each drive. */
const waitingOfAtom = family((_: Drive) => keepAlive(make(NothingWaits)));

export const waitingAtom = make((get): WaitingState => {
  const drive = get(connectedDriveAtom);
  return drive ? get(waitingOfAtom(drive)) : NothingWaits;
});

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
          Effect.sleep(PAGE_POLICY.round.waiting),
        ]);
  }
});

/** Sends what waits for the drive, for as long as something mounts this. */
export const sendWaitingAtom = make((get) => {
  const drive = get(connectedDriveAtom);
  if (!drive) return Effect.void;
  if (drive.isRenewed) get(accessAtom);
  return sendTo(drive, get.registry);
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
      const drive = get(exportDriveAtom);
      if (items.length === 0 || !drive) return null;
      if (drive !== get(connectedDriveAtom)) {
        yield* connectDrive(drive, get.registry);
      }
      const pattern = get(exportPatternAtom);
      yield* settleEdits(get.registry);
      // Firefox asks the user, and an export does not wait for the answer.
      yield* Effect.forkDetach(keepStorage);
      const { vfs, send, waiting } = yield* nearDrive(drive);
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
                const saved = yield* saveExport(vfs, name, file);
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
