import type {
  Entry,
  FileEntry,
  ReadError,
  Vfs as VfsService,
} from "@shikanime-studio/vfs";
import type { Drives } from "../drive/drives";
import type { KeptPlace, KeptProject, Place, SourceKept } from "./place";
import type { Project, ProjectPhoto, Source } from "./projects";
import { Denied, NotFound, Vfs } from "@shikanime-studio/vfs";
import { Effect, Result, Stream } from "effect";
import { baseName, isSidecar, SidecarEnding } from "../photos/fs";
import {
  folderPlace,
  isHandle,
  isInDrive,
  openBrowserPlace,
  openDrivePlace,
} from "./place";
import { keptOf, projectKey } from "./projects";

/** The photos of a project as one place, so that nothing else has to know. */

type Files = typeof VfsService.Service;

/**
 * Whether a source can be read: it can, the browser or the drive wants to ask
 * first, or it is not there, such as a disk that is not connected.
 */
export type Reach = "here" | "asks" | "away";

export interface SourceState {
  readonly source: Source;
  readonly reach: Reach;
  /** Files of the project that are no longer in it. */
  readonly missing: number;
}

/** A file where it is from. The project itself never changes one. */
export interface Origin {
  readonly vfs: Files;
  readonly source: Source;
  /** What the source calls it, and the name it has there. */
  readonly file: string;
  readonly fileName: string;
}

export interface ProjectPlace extends Place {
  readonly kept: KeptProject;
  readonly project: Project;
  /** Where a file of it is for real. Nothing for one that can't be reached. */
  readonly originOf: (id: string) => Origin | null;
  /** How the sources were when the photos were last listed. */
  readonly sources: () => readonly SourceState[];
}

export const isProjectPlace = (place: Place | null): place is ProjectPlace =>
  place !== null && "project" in place;

/** The id of the project that a place is, if it is one. */
export const projectIdOf = (place: Place | null): string | undefined =>
  isProjectPlace(place) ? place.project.id : undefined;

const Root = "";

const renamed = (file: File, name: string): File =>
  file.name === name
    ? file
    : new File([file], name, {
        type: file.type,
        lastModified: file.lastModified,
      });

/**
 * The TIFFs beside the photos of a project that are not in it, each as
 * one more file of the project, named after its photo.
 */
function lateSidecars(
  photos: readonly ProjectPhoto[],
  entries: readonly Entry[],
) {
  const taken = new Set(photos.map(({ file }) => file));
  const owners = new Map(
    photos.map((photo) => [baseName(photo.fileName), photo]),
  );
  return entries.flatMap((entry) => {
    if (entry.kind !== "file" || taken.has(entry.id)) return [];
    const owner = isSidecar(entry) && owners.get(baseName(entry.name));
    if (!owner) return [];
    const photo: ProjectPhoto = {
      ...{ id: `${owner.id}${SidecarEnding}`, source: owner.source },
      ...{ file: entry.id, fileName: entry.name, size: entry.size },
      name: `${baseName(owner.name)}${SidecarEnding}`,
    };
    return [{ photo, entry }];
  });
}

/** A file under the name that it has in the project. */
const entryOf = (photo: ProjectPhoto, entry: FileEntry): FileEntry => ({
  ...entry,
  id: photo.id,
  name: photo.name,
});

/** What a source that can't be listed has: nothing, and why. */
const unlisted = (source: Source, failure: ReadError) => {
  const reach: Reach = failure._tag === "Denied" ? "asks" : "away";
  return { state: { source, reach, missing: 0 }, entries: [], late: [] };
};

/** The photos of a source that are still in it, and what came after them. */
function listed(
  source: Source,
  wanted: readonly ProjectPhoto[],
  found: readonly Entry[],
) {
  const there = new Map(found.map((entry) => [entry.id, entry]));
  const entries = wanted.flatMap((photo) => {
    const entry = there.get(photo.file);
    return entry?.kind === "file" ? [entryOf(photo, entry)] : [];
  });
  const missing = wanted.length - entries.length;
  const state: SourceState = { source, reach: "here", missing };
  const late = lateSidecars(wanted, found);
  const added = late.map(({ photo, entry }) => entryOf(photo, entry));
  return {
    ...{ state, entries: [...entries, ...added] },
    late: late.map(({ photo }) => photo),
  };
}

const listSource = Effect.fnUntraced(function* (
  { photos }: Project,
  source: Source,
  vfs: Files | undefined,
) {
  const listing = yield* Effect.result(
    vfs ? vfs.list(vfs.root) : Effect.fail(new NotFound({ id: source.id })),
  );
  if (Result.isFailure(listing)) return unlisted(source, listing.failure);
  const wanted = photos.filter((photo) => photo.source === source.id);
  return listed(source, wanted, listing.success);
});

/** The photos of a project, by their ids, and how its sources are. */
function photosOf(project: Project, files: ReadonlyMap<string, Files>) {
  const photos = new Map(project.photos.map((photo) => [photo.id, photo]));
  let states: readonly SourceState[] = [];
  /**
   * Files that say what was done to photos, and came after those were added:
   * Fade makes them once there is something to say.
   */
  let latecomers: ReadonlyMap<string, ProjectPhoto> = new Map();
  const list = Effect.gen(function* () {
    const found = yield* Effect.forEach(
      project.sources,
      (source) => listSource(project, source, files.get(source.id)),
      { concurrency: "unbounded" },
    );
    states = found.map(({ state }) => state);
    latecomers = new Map(
      found.flatMap(({ late }) => late).map((photo) => [photo.id, photo]),
    );
    return found.flatMap(({ entries }): readonly Entry[] => entries);
  });
  return {
    list,
    get: (id: string) => photos.get(id) ?? latecomers.get(id),
    /** Only of those that were added, and not of what came after. */
    addedSizeOf: (id: string) => photos.get(id)?.size,
    sources: () => states,
  };
}

/** Reads from the sources. The files belong to those, so nothing is written. */
function readOnlyVfs(
  files: ReadonlyMap<string, Files>,
  photos: ReturnType<typeof photosOf>,
): Files {
  const find = (id: string) =>
    Effect.suspend(() => {
      const photo = photos.get(id);
      const vfs = photo && files.get(photo.source);
      return vfs
        ? Effect.succeed({ photo, vfs })
        : Effect.fail(new NotFound({ id }));
    });
  const refuse = () => Effect.fail(new Denied());
  return Vfs.from({
    abilities: {
      isShared: false,
      // A single one that is far away makes reading all of them slow.
      isOffline: [...files.values()].every(
        ({ abilities }) => abilities.isOffline,
      ),
      isGuarded: false,
    },
    root: Root,
    list: (folder) =>
      folder === Root ? photos.list : Effect.fail(new NotFound({ id: folder })),
    stat: Effect.fnUntraced(function* (id: string) {
      const { photo, vfs } = yield* find(id);
      const entry = yield* vfs.stat(photo.file);
      if (entry.kind !== "file") return yield* new NotFound({ id });
      return entryOf(photo, entry);
    }),
    read: (id, part) =>
      Stream.unwrap(
        Effect.map(find(id), ({ photo, vfs }) => vfs.read(photo.file, part)),
      ),
    file: (id) =>
      Effect.flatMap(find(id), ({ photo, vfs }) =>
        Effect.map(vfs.file(photo.file), (file) => renamed(file, photo.name)),
      ),
    ...{ create: refuse, replace: refuse, makeFolder: refuse, remove: refuse },
  });
}

/** `files` has those that could be opened, by the ids of their sources. */
export function makeProjectPlace(
  project: Project,
  files: ReadonlyMap<string, Files>,
): ProjectPlace {
  const photos = photosOf(project, files);
  return {
    ...{ name: project.name, isOwn: false, project },
    vfs: readOnlyVfs(files, photos),
    kept: { project: project.id },
    keyOf: (id) => projectKey(project.id, id),
    addedSizeOf: photos.addedSizeOf,
    originOf: (id) => {
      const photo = photos.get(id);
      const vfs = photo && files.get(photo.source);
      const source = project.sources.find(({ id }) => id === photo?.source);
      if (!vfs || !source) return null;
      return { vfs, source, file: photo.file, fileName: photo.fileName };
    },
    sources: photos.sources,
  };
}

/** The place that a source is, if it can be opened at all. */
export const openSource = (
  kept: SourceKept,
): Effect.Effect<Place | null, never, Drives> => {
  if (kept === "browser") {
    return Effect.orElseSucceed(openBrowserPlace, () => null);
  }
  return isInDrive(kept)
    ? openDrivePlace(kept)
    : Effect.succeed(folderPlace(kept));
};

export const openProjectPlace = Effect.fnUntraced(function* (project: Project) {
  const files = new Map<string, Files>();
  for (const source of project.sources) {
    const kept = keptOf(source);
    const place = kept && (yield* openSource(kept));
    if (place) files.set(source.id, place.vfs);
  }
  return makeProjectPlace(project, files);
});

/** The folders among the sources of a place, which a browser may ask about. */
export const foldersOf = (
  place: Place,
): readonly FileSystemDirectoryHandle[] => {
  const kept: ReadonlyArray<KeptPlace | null> = isProjectPlace(place)
    ? place.project.sources.map(keptOf)
    : [place.kept];
  return kept.filter((one) => one !== null).filter(isHandle);
};
