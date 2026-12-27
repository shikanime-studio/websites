import type { ReadError } from "@shikanime-studio/vfs";
import type { DriveKind } from "../drive/drives";
import {
  contentsOf,
  freeName,
  isName,
  layerPrivate,
  makeCached,
  makeDirectory,
  trim,
  Vfs,
  within,
} from "@shikanime-studio/vfs";
import { Effect } from "effect";
import { driveOf } from "../drive/drives";

/** A folder of a drive. */
export interface DriveFolder {
  /** Its id there. */
  readonly drive: string;
  /** Which drive. The studio's, where nothing is said. */
  readonly kind?: DriveKind;
  readonly name: string;
}

/** A folder, the storage that the browser has for Fade, or one of a drive. */
export type SourceKept = FileSystemDirectoryHandle | "browser" | DriveFolder;

/** The photos of a project, which can be from several of those. */
export interface KeptProject {
  readonly project: string;
}

export type KeptPlace = SourceKept | KeptProject;

export const isProject = (kept: KeptPlace): kept is KeptProject =>
  typeof kept === "object" && "project" in kept;

export const isInDrive = (kept: KeptPlace): kept is DriveFolder =>
  typeof kept === "object" && "drive" in kept;

export const kindOf = ({ kind }: Pick<DriveFolder, "kind">): DriveKind =>
  kind ?? "studio";

/** What tells one place from another, for as long as Fade is open. */
const identityOf = (kept: KeptPlace) => {
  if (isProject(kept)) return `project ${kept.project}`;
  if (isInDrive(kept)) return `${kindOf(kept)} ${kept.drive}`;
  return kept;
};

/**
 * Where the open photos are. The rest of Fade reads them through `vfs`, and
 * does not know whether that is a folder on the computer or somewhere else.
 */
export interface Place {
  /** As the user knows it. */
  readonly name: string;
  readonly vfs: typeof Vfs.Service;
  /** What finds it again on the next visit. */
  readonly kept: KeptPlace;
  /** Fade put the files there itself, so it can also take them away. */
  readonly isOwn: boolean;
  /**
   * What the edits of a photo are kept under, by its id. Without it that is told
   * by the file.
   */
  readonly keyOf?: (id: string) => string;
}

/**
 * Whether these are one place, as it was and as it is now: a project that was
 * renamed, or that has more photos, is still that project.
 */
export const isSamePlace = (one: Place | null, other: Place | null): boolean =>
  one === other ||
  (one !== null &&
    other !== null &&
    identityOf(one.kept) === identityOf(other.kept));

/** A folder that the user picked. */
export const folderPlace = (handle: FileSystemDirectoryHandle): Place => ({
  name: handle.name,
  vfs: makeDirectory(handle),
  kept: handle,
  isOwn: false,
});

/**
 * Copies of photos in the storage that the browser has for Fade, for the
 * browsers that cannot open a folder. Each call gives another place, so that
 * what shows it reads it again.
 */
export const openBrowserPlace: Effect.Effect<Place, ReadError> = Effect.map(
  Effect.provide(Vfs, layerPrivate("photos")),
  (vfs) => ({
    name: "Photos in this browser",
    vfs,
    kept: "browser",
    isOwn: true,
  }),
);

/** Bytes of downloaded photos that stay from one visit to the next. */
const CopiesRoom = 4 * 1024 ** 3;

/**
 * A folder of the drive. Photos are downloaded when they are first looked at,
 * and the browser keeps a copy where it can.
 */
export const openDrivePlace = (kept: DriveFolder): Effect.Effect<Place> =>
  Effect.gen(function* () {
    const drive = yield* driveOf(kindOf(kept));
    const vfs = yield* Effect.provide(Vfs, layerPrivate("drive")).pipe(
      Effect.tap((near) => trim(near, CopiesRoom)),
      Effect.flatMap((near) => makeCached(drive, near)),
      Effect.catch((error) =>
        Effect.as(
          Effect.logWarning("Photos of the drive are not kept:", error),
          drive,
        ),
      ),
    );
    return {
      ...{ name: kept.name, kept, isOwn: false },
      vfs: within(vfs, kept.drive),
    };
  });

/** What some places cannot have in a name. */
const Unusual = /[^\p{L}\p{N}.-]+/gu;
const Ending = /\.[\p{L}\p{N}]{1,8}$/u;
/** Of the start of a name: a character can take four of its 255 bytes. */
const MaxStart = 50;

/** A name that every place can keep, also with a number behind it. */
export const plainName = (name: string): string => {
  if (isName(name) && isName(`${name} (999)`)) return name;
  const safe = name.replace(Unusual, "_");
  const [ending = ""] = Ending.exec(safe) ?? [];
  const start = Array.from(safe.slice(0, safe.length - ending.length));
  const short = start.slice(0, MaxStart).join("");
  return ending ? `${short || "photo"}${ending}` : `${short}_`;
};

/**
 * Copies files into a place, beside those of the same name. Gives the names
 * they have there, and each to `onAdded` once it is, for who has to know of
 * those that are there when a later one fails.
 */
export const addFiles = Effect.fnUntraced(function* (
  { vfs }: Place,
  files: readonly File[],
  onAdded?: (name: string) => void,
) {
  const taken = new Set((yield* vfs.list(vfs.root)).map(({ name }) => name));
  const names: string[] = [];
  for (const file of files) {
    const name = freeName(plainName(file.name), taken);
    yield* vfs.create({ folder: vfs.root, name, ...contentsOf(file) });
    taken.add(name);
    names.push(name);
    onAdded?.(name);
  }
  return names;
});

/** Ask the browser not to empty its storage by itself. It may say no. */
export const keepStorage: Effect.Effect<void> = Effect.ignore(
  Effect.tryPromise(() => navigator.storage.persist()),
);
