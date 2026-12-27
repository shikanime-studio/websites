import type { Outbox, ReadError } from "@shikanime-studio/vfs";
import {
  browserTurn,
  layerPrivate,
  makeCached,
  makeOutbox,
  makeRemembered,
  makeTiers,
  memoryTier,
  privateTier,
  Vfs,
} from "@shikanime-studio/vfs";
import { layerDrive } from "@shikanime-studio/vfs/drive";
import { layerGoogle } from "@shikanime-studio/vfs/google";
import { Effect, Schema } from "effect";
import { HAS_GOOGLE_DRIVE, TRANSFERT_SITE } from "../config";
import { googleToken } from "./google-access";

/** The drives that Fade knows. Only one is connected at a time. */
export const DriveKindSchema = Schema.Literals(["studio", "google"]);
export type DriveKind = typeof DriveKindSchema.Type;

/** Those that people can choose from. */
export const OfferedDrives: readonly DriveKind[] = HAS_GOOGLE_DRIVE
  ? ["google", "studio"]
  : ["studio"];
export const isOffered = (kind: DriveKind): boolean =>
  OfferedDrives.includes(kind);

interface DriveInfo {
  readonly name: string;
  /** Where its owner sees the files. */
  readonly page: string;
}

export const Drives: Readonly<Record<DriveKind, DriveInfo>> = {
  studio: {
    name: "Transfert",
    page: `${TRANSFERT_SITE}/drive`,
  },
  google: {
    name: "Google Drive",
    page: "https://drive.google.com",
  },
};

const layers = {
  studio: layerDrive({ url: TRANSFERT_SITE }),
  google: layerGoogle({ token: googleToken }),
};

/**
 * The files of a drive, as it has them now. For sync, which must hear from the
 * drive itself that another device was first. Everything else asks `nearDrive`.
 */
export const driveOf = (kind: DriveKind): Effect.Effect<typeof Vfs.Service> =>
  Effect.provide(Vfs, layers[kind]);

const MiB = 1024 ** 2;
/** Bytes of photos of the drive that are kept while Fade is open. */
const MemoryRoom = 128 * MiB;
/** Bytes that stay in the browser from one visit to the next. */
const BrowserRoom = 4 * 1024 * MiB;

/** The browser's own storage of this name, or nothing when it has none. */
const privatePlace = (name: string) =>
  Effect.provide(Vfs, layerPrivate(name)).pipe(
    Effect.catch((error: ReadError) =>
      Effect.as(Effect.logWarning(`Nothing is kept in ${name}:`, error), null),
    ),
  );

const openNearDrive = (kind: DriveKind) =>
  Effect.gen(function* () {
    const drive = yield* driveOf(kind);
    const lists = yield* privatePlace(`drive-lists-${kind}`);
    const outbox = yield* privatePlace(`drive-outbox-${kind}`);
    const tiers = yield* makeTiers([
      memoryTier(MemoryRoom),
      privateTier("drive", BrowserRoom),
    ]);
    const vfs = makeCached(lists ? makeRemembered(drive, lists) : drive, tiers);
    if (!outbox) {
      return { vfs, send: Effect.void, waiting: Effect.succeed([]) };
    }
    const lock = `fade-drive-outbox-${kind}`;
    return makeOutbox(vfs, outbox, {
      journalTurn: browserTurn(lock),
      sendTurn: browserTurn(`${lock}-send`),
      listNow: drive.list,
    });
  });

const opened = new Map<DriveKind, Effect.Effect<Outbox>>();

/**
 * The files of a drive, from wherever they are nearest: in memory, in the
 * browser's storage, and only then in the drive. New files go the same way, so
 * they are safe before the drive has them. There is one for the whole page, so
 * that nothing is removed that another part of it reads.
 */
export const nearDrive = (kind: DriveKind): Effect.Effect<Outbox> =>
  Effect.suspend(() => {
    const before = opened.get(kind);
    if (before) return before;
    const open = Effect.runSync(
      Effect.cached(Effect.uninterruptible(openNearDrive(kind))),
    );
    opened.set(kind, open);
    return open;
  });
