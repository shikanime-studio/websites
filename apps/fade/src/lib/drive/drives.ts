import type { OpenList } from "@shikanime-studio/plugins";
import type { Near, ReadError } from "@shikanime-studio/vfs";
import type { MessageKey } from "../../i18n/messages";
import * as Boxes from "@shikanime-studio/boites-sdk/boxes";
import * as Files from "@shikanime-studio/boites-sdk/files";
import {
  boitesPerson,
  boitesToken,
  hasBoitesAccess,
} from "@shikanime-studio/foundation/boites/access";
import { openBoites } from "@shikanime-studio/foundation/boites/permission";
import { Plugin } from "@shikanime-studio/plugins";
import {
  makeTiers,
  memoryTier,
  onlyFor,
  openNear,
  privateTier,
  Vfs,
} from "@shikanime-studio/vfs";
import { driveUsage, layerDrive } from "@shikanime-studio/vfs/drive";
import { Context, Effect, Layer, Schema, Scope } from "effect";
import { family } from "effect/reactivity/Atom";
import { tokenOfProject } from "../boites/project-access";
import { BOITES_SITE, TRANSFERT_SITE } from "../config";
import { keepOwner, keptOwner } from "./drive-owner";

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
  /**
   * Fade no longer keeps anything new there, so it is not offered. The folders
   * that are from it still open.
   */
  readonly isFormer?: boolean;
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

/** Transfert's. What was kept before there was a choice is from this one. */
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
  connect: Effect.flatMap(whose, (owner) => keepOwner(StudioDrive, owner)).pipe(
    Effect.mapError((cause) => new ConnectFailed({ cause })),
  ),
  whose,
  disconnect: Effect.void,
  isRenewed: false,
  isFormer: true,
  says: {
    notConnected: "drive.signedOut.studio",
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

/** Nobody chose yet where their files in Boites go, or there is no room. */
export class NoPlace extends Schema.TaggedError<NoPlace>()("NoPlace", {}) {}

const boitesOptions = { site: BOITES_SITE, token: boitesToken };

/** A client works for as long as its scope is open, which is the page's. */
const filesInBoites = (options: Files.FilesOptions) =>
  Effect.runSync(
    Effect.cached(
      Effect.uninterruptible(
        Effect.map(
          Layer.buildWithScope(Files.layer(options), Scope.makeUnsafe()),
          (services) => Context.get(services, Vfs),
        ),
      ),
    ),
  );

const findPlace = Effect.gen(function* () {
  const api = yield* Boxes.Boxes;
  const { quota } = yield* api.box({ box: Boxes.DriveBox });
  if (quota === 0) return yield* new NoPlace();
}).pipe(
  Effect.provide(Boxes.layer(boitesOptions)),
  Effect.timeout("20 seconds"),
);

export const BoitesDrive = "boites";

const boites: Drive = {
  id: BoitesDrive,
  name: "Boites",
  page: BOITES_SITE,
  order: 10,
  files: filesInBoites(boitesOptions),
  // Whoever has access already needs no window.
  prepare: boitesPerson.pipe(
    Effect.catchTag("Denied", () => Effect.void),
    Effect.ignore({ log: true }),
  ),
  connect: Effect.gen(function* () {
    if (!hasBoitesAccess()) yield* openBoites;
    const person = yield* boitesPerson;
    yield* findPlace;
    yield* keepOwner(BoitesDrive, person);
  }).pipe(Effect.mapError((cause) => new ConnectFailed({ cause }))),
  whose: boitesPerson,
  // The permission stays in Accounts, where it is taken back.
  disconnect: Effect.void,
  isRenewed: true,
  says: {
    notConnected: "drive.connectFailed",
    signIn: "drive.signIn",
    signedOut: "drive.signedOut.boites",
    silent: "drive.silent.boites",
  },
};

/**
 * The files of a project, as a drive of its own. They are in Boites, in the
 * room of its owner, and everyone in the project opens them. There is one for
 * the whole page, so that Fade's server is not asked again for each use of it.
 */
export const projectDrive = family((project: string): Drive => ({
  ...boites,
  id: `project-${encodeURIComponent(project)}`,
  files: filesInBoites({
    ...{ site: BOITES_SITE, box: project, token: tokenOfProject(project) },
  }),
  prepare: Effect.void,
  connect: Effect.void,
  whose: Effect.succeed(null),
  isDirect: true,
}));

/** The drives that Fade comes with. Only one is connected at a time. */
export const ownDrives: readonly Drive[] = [boites, studio];

export const compareDrives = (a: Drive, b: Drive): number => a.order - b.order;

/** What plugins add drives to. */
export class DriveList extends Context.Service<
  DriveList,
  OpenList.OpenList<Drive>
>()("fade/DriveList") {}

export const drivePlugin = (drive: Drive): Plugin.Plugin =>
  Plugin.make({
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

/** `name` is of the drive and whose it is, as two people can share a browser. */
const openNearDrive = (
  { files, whose = Effect.succeed(null), isDirect = false }: Drive,
  name: string,
  owner: string | null,
) =>
  Effect.gen(function* () {
    const tiers = yield* makeTiers([
      memoryTier(MemoryRoom),
      privateTier("drive", BrowserRoom),
    ]);
    const near = yield* openNear({ far: yield* files, name, tiers, isDirect });
    return owner === null ? near : onlyFor(owner, whose, near);
  });

const opened = new Map<string, Effect.Effect<Near>>();

/**
 * The files of a drive, from wherever they are nearest: in memory, in the
 * browser's storage, and only then in the drive. New files go the same way, so
 * they are safe before the drive has them. There is one for the whole page, so
 * that nothing is removed that another part of it reads.
 */
export const nearDrive = (drive: Drive): Effect.Effect<Near> =>
  Effect.suspend(() => {
    const owner = drive.whose && !drive.isDirect ? keptOwner(drive.id) : null;
    const id = owner === null ? drive.id : `${drive.id}-${owner}`;
    const before = opened.get(id);
    if (before) return before;
    const open = Effect.runSync(
      Effect.cached(Effect.uninterruptible(openNearDrive(drive, id, owner))),
    );
    opened.set(id, open);
    return open;
  });
