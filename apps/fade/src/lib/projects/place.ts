import type { ReadError } from "@shikanime-studio/vfs";
import type { Drive } from "../drive/drives";
import {
  contentsOf,
  freeName,
  isName,
  layerPrivate,
  makeDirectory,
  Vfs,
  within,
} from "@shikanime-studio/vfs";
import { Effect, Option, Schema } from "effect";
import { deviceDrive, deviceOfKind } from "../devices/device-drive";
import {
  Drives,
  findDrive,
  nearDrive,
  projectDrive,
  sharedDrive,
  StudioDrive,
} from "../drive/drives";

/** A folder of a drive. */
const DriveFolderSchema = Schema.Struct({
  /** Its id there. */
  drive: Schema.String,
  /** The id of the drive. The studio's, where nothing is said. */
  kind: Schema.optional(Schema.String),
  /** The shared project whose folder it is in, instead of a drive of one's own. */
  shared: Schema.optional(Schema.String),
  name: Schema.String,
});
export type DriveFolder = typeof DriveFolderSchema.Type;
export const isDriveFolder = Schema.is(DriveFolderSchema);

export const isHandle = (kept: unknown): kept is FileSystemDirectoryHandle =>
  typeof FileSystemDirectoryHandle !== "undefined" &&
  kept instanceof FileSystemDirectoryHandle;

/** A folder, the storage that the browser has for Fade, or one of a drive. */
export type SourceKept = FileSystemDirectoryHandle | "browser" | DriveFolder;

/** The photos of a project, which can be from several of those. */
const KeptProjectSchema = Schema.Struct({ project: Schema.String });
export type KeptProject = typeof KeptProjectSchema.Type;

export const KeptPlaceSchema = Schema.Union([
  Schema.declare(isHandle),
  Schema.Literal("browser"),
  DriveFolderSchema,
  KeptProjectSchema,
]);
export type KeptPlace = typeof KeptPlaceSchema.Type;

export const isProject = (kept: KeptPlace): kept is KeptProject =>
  typeof kept === "object" && "project" in kept;

export const isInDrive = (kept: KeptPlace): kept is DriveFolder =>
  typeof kept === "object" && "drive" in kept;

export const kindOf = ({ kind }: Pick<DriveFolder, "kind">): string =>
  kind ?? StudioDrive;

/** What the box of a project says it is kept in. Its `shared` tells which. */
export const BoxKind = "box";
export const isBox = (
  kept: DriveFolder,
): kept is DriveFolder & { readonly shared: string } =>
  kept.kind === BoxKind && kept.shared !== undefined;

/** The drive that a folder is in. None when Fade has no such drive. */
export const driveOf = (
  drives: readonly Drive[],
  kept: Pick<DriveFolder, "kind" | "shared">,
): Drive | null => {
  if (kept.shared !== undefined) {
    return kept.kind === BoxKind
      ? projectDrive(kept.shared)
      : sharedDrive(kept.shared);
  }
  return Option.match(deviceOfKind(kindOf(kept)), {
    onNone: () => findDrive(drives, kindOf(kept)),
    onSome: (device) => deviceDrive(device),
  });
};

/** What tells one place from another, for as long as Fade is open. */
const identityOf = (kept: KeptPlace) => {
  if (isProject(kept)) return `project ${kept.project}`;
  if (isInDrive(kept)) {
    return `${kindOf(kept)} ${kept.shared ?? ""} ${kept.drive}`;
  }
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
  /**
   * How large a file was when it was added. What is written into a photo later,
   * such as its stars, may make it larger, and it is still that photo.
   */
  readonly addedSizeOf?: (id: string) => number | undefined;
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

/**
 * A folder of the drive. Photos are downloaded when they are first looked at,
 * and the browser keeps a copy where it can. None when Fade has no such drive.
 */
export const openDrivePlace = Effect.fnUntraced(function* (kept: DriveFolder) {
  const drive = driveOf(yield* Drives, kept);
  if (!drive) return null;
  const { vfs } = yield* nearDrive(drive);
  return {
    ...{ name: kept.name, kept, isOwn: false },
    vfs: within(vfs, kept.drive),
  } satisfies Place;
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
  { log: true },
);
