import type { OpenList, Plugin } from "@shikanime-studio/plugins";
import type { Outbox, ReadError } from "@shikanime-studio/vfs";
import type { MessageKey } from "../../i18n/messages";
import { definePlugin } from "@shikanime-studio/plugins";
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
import { driveUsage, layerDrive } from "@shikanime-studio/vfs/drive";
import { layerGoogle } from "@shikanime-studio/vfs/google";
import { Context, Effect, Schema } from "effect";
import { HAS_GOOGLE_DRIVE, TRANSFERT_SITE } from "../config";
import { keepOwner, keptOwner, onlyFor } from "./drive-owner";
import {
  connectGoogle,
  forgetGoogle,
  googleToken,
  loadGoogle,
} from "./google-access";

/** The drive gave no access, whatever it is. */
export class ConnectFailed extends Schema.TaggedError<ConnectFailed>()(
  "ConnectFailed",
  { cause: Schema.Defect() },
) {}

export interface Drive {
  /** Kept with the folders that are from it, so it never changes. */
  readonly id: string;
  readonly name: string;
  /** Where its owner sees the files. */
  readonly page: string;
  /** Those with a lower one are offered first. */
  readonly order: number;
  /**
   * The files as the drive has them now. For sync, which must hear from the
   * drive itself that another device was first. Everything else asks
   * `nearDrive`.
   */
  readonly files: Effect.Effect<typeof Vfs.Service>;
  /** Runs while there is a button to connect it on screen. */
  readonly prepare: Effect.Effect<void>;
  /** Run it in the click, for a drive that asks in a window of its own. */
  readonly connect: Effect.Effect<void, ConnectFailed>;
  readonly disconnect: Effect.Effect<void>;
  /**
   * Whose files it has now, for a drive that goes by who is signed in there.
   * Null when it does not say.
   */
  readonly whose?: Effect.Effect<string | null, ReadError>;
  /** Whether its access ends by itself, and `connect` gives it again. */
  readonly isRenewed: boolean;
  /** New files are there at once or not at all, and none waits in the browser. */
  readonly isDirect?: boolean;
  readonly says: {
    readonly notConnected: MessageKey;
    /** The words of a link to its page, where that is what helps. */
    readonly signIn?: MessageKey;
    readonly signedOut: MessageKey;
    /** Why a folder of it may not open. */
    readonly silent: MessageKey;
  };
}

/** What was kept before there was a choice is from this one. */
export const StudioDrive = "studio";

const usage = driveUsage({ url: TRANSFERT_SITE });
const whose = Effect.map(usage, ({ whose = null }) => whose);

const studio: Drive = {
  id: StudioDrive,
  name: "Transfert",
  page: `${TRANSFERT_SITE}/drive`,
  order: 20,
  files: Effect.provide(Vfs, layerDrive({ url: TRANSFERT_SITE })),
  prepare: Effect.void,
  connect: Effect.flatMap(whose, keepOwner).pipe(
    Effect.mapError((cause) => new ConnectFailed({ cause })),
  ),
  whose,
  disconnect: Effect.void,
  isRenewed: false,
  says: {
    notConnected: "drive.connectFailed",
    signIn: "drive.signIn",
    signedOut: "drive.signedOut.studio",
    silent: "drive.silent.studio",
  },
};

/**
 * The folder that the people of a shared project have in Transfert, as a drive
 * of its own. Anyone in the project can open it, without a drive.
 */
export const sharedDrive = (project: string): Drive => ({
  ...studio,
  id: `shared-${encodeURIComponent(project)}`,
  files: Effect.provide(Vfs, layerDrive({ url: TRANSFERT_SITE, project })),
  isDirect: true,
});

const google: Drive = {
  id: "google",
  name: "Google Drive",
  page: "https://drive.google.com",
  order: 10,
  files: Effect.provide(Vfs, layerGoogle({ token: googleToken })),
  prepare: Effect.ignore(loadGoogle),
  connect: Effect.mapError(
    connectGoogle,
    (cause) => new ConnectFailed({ cause }),
  ),
  disconnect: forgetGoogle,
  isRenewed: true,
  says: {
    notConnected: "drive.googleRefused",
    signedOut: "drive.signedOut.google",
    silent: "drive.silent.google",
  },
};

/** The drives that Fade comes with. Only one is connected at a time. */
export const ownDrives: readonly Drive[] = HAS_GOOGLE_DRIVE
  ? [google, studio]
  : [studio];

export const compareDrives = (a: Drive, b: Drive): number => a.order - b.order;

/** What plugins add drives to. */
export class DriveList extends Context.Service<DriveList, OpenList<Drive>>()(
  "fade/DriveList",
) {}

export const drivePlugin = (drive: Drive): Plugin =>
  definePlugin({
    id: `fade.drive.${drive.id}`,
    needs: [DriveList],
    start: Effect.gen(function* () {
      const drives = yield* DriveList;
      yield* drives.add(drive);
    }),
  });

/** The drives there are, for what opens a folder of one. */
export class Drives extends Context.Service<Drives, readonly Drive[]>()(
  "fade/Drives",
) {}

export const findDrive = (
  drives: readonly Drive[],
  id: string | null | undefined,
): Drive | null => drives.find((drive) => drive.id === id) ?? null;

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

/** `id` is of the drive and whose it is, as two people can share a browser. */
const openNearDrive = (
  { files, whose = Effect.succeed(null), isDirect = false }: Drive,
  id: string,
  owner: string | null,
) =>
  Effect.gen(function* () {
    const drive = yield* files;
    const lists = yield* privatePlace(`drive-lists-${id}`);
    const outbox = isDirect ? null : yield* privatePlace(`drive-outbox-${id}`);
    const tiers = yield* makeTiers([
      memoryTier(MemoryRoom),
      privateTier("drive", BrowserRoom),
    ]);
    const vfs = makeCached(lists ? makeRemembered(drive, lists) : drive, tiers);
    if (!outbox) {
      return { vfs, send: Effect.void, waiting: Effect.succeed([]) };
    }
    const lock = `fade-drive-outbox-${id}`;
    const waiting = makeOutbox(vfs, outbox, {
      journalTurn: browserTurn(lock),
      sendTurn: browserTurn(`${lock}-send`),
      listNow: drive.list,
    });
    return owner === null ? waiting : onlyFor(owner, whose, waiting);
  });

const opened = new Map<string, Effect.Effect<Outbox>>();

/**
 * The files of a drive, from wherever they are nearest: in memory, in the
 * browser's storage, and only then in the drive. New files go the same way, so
 * they are safe before the drive has them. There is one for the whole page, so
 * that nothing is removed that another part of it reads.
 */
export const nearDrive = (drive: Drive): Effect.Effect<Outbox> =>
  Effect.suspend(() => {
    const owner = drive.whose && !drive.isDirect ? keptOwner() : null;
    const id = owner === null ? drive.id : `${drive.id}-${owner}`;
    const before = opened.get(id);
    if (before) return before;
    const open = Effect.runSync(
      Effect.cached(Effect.uninterruptible(openNearDrive(drive, id, owner))),
    );
    opened.set(id, open);
    return open;
  });
