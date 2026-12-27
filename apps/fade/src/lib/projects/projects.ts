import type { ExportOptions } from "@shikanime-studio/images";
import type { DriveFolder, SourceKept } from "./place";
import { ExportOptionsSchema } from "@shikanime-studio/images";
import { freeName } from "@shikanime-studio/vfs";
import { Option, Schema } from "effect";

import { baseName } from "../photos/fs";
import { isInDrive } from "./place";

/**
 * A project as data: which photos it has, wherever they are, and where the user
 * was. Nothing here touches storage, files or React.
 *
 * It points to files and never holds or changes them. Its edits are in the
 * store of all edits, under keys of its own, so that a photo can look another
 * way in each project.
 */

export const isHandle = (kept: unknown): kept is FileSystemDirectoryHandle =>
  typeof FileSystemDirectoryHandle !== "undefined" &&
  kept instanceof FileSystemDirectoryHandle;

/**
 * Where photos come from: a kind of place, and what finds it again. Both are
 * open, so that a kind that this Fade does not know is kept, and its photos are
 * only away.
 */
const SourceSchema = Schema.Struct({
  id: Schema.String,
  /** As the user knows it. */
  name: Schema.String,
  kind: Schema.String,
  data: Schema.Unknown,
});

const ProjectPhotoSchema = Schema.Struct({
  /** Its edits are kept under this, whatever becomes of the file. */
  id: Schema.String,
  source: Schema.String,
  /** What the source calls the file. */
  file: Schema.String,
  fileName: Schema.String,
  size: Schema.Finite,
  /** In the project, where two cameras may both have had a `DSC1.JPG`. */
  name: Schema.String,
});

export const ProjectFormat = 1;

export const ProjectSchema = Schema.Struct({
  /** A newer Fade counts on, and an older one then leaves it alone. */
  format: Schema.Literal(ProjectFormat),
  id: Schema.String,
  name: Schema.String,
  createdAt: Schema.Finite,
  editedAt: Schema.Finite,
  sources: Schema.Array(SourceSchema),
  photos: Schema.Array(ProjectPhotoSchema),
  /** The name of the photo that was on screen. */
  shown: Schema.NullOr(Schema.String),
  exportOptions: Schema.optionalKey(ExportOptionsSchema),
}).check(
  Schema.makeFilter(({ sources, photos }) => {
    const ids = new Set(sources.map(({ id }) => id));
    return (
      (new Set(photos.map(({ name }) => name)).size === photos.length &&
        photos.every(({ source }) => ids.has(source))) ||
      "Two photos have one name, or one is from nowhere"
    );
  }),
);

export type Source = typeof SourceSchema.Type;
export type ProjectPhoto = typeof ProjectPhotoSchema.Type;
export type Project = typeof ProjectSchema.Type;

/** What is stored of a place. A handle can be, although not as text. */
export function sourceOf(id: string, name: string, kept: SourceKept): Source {
  if (kept === "browser") return { id, name, kind: "browser", data: null };
  const kind = isInDrive(kept) ? "drive" : "folder";
  return { id, name, kind, data: kept };
}

/** The place that a source is, or nothing for a kind that is not known here. */
export function keptOf({ kind, data }: Source): SourceKept | null {
  if (kind === "browser") return "browser";
  if (typeof data !== "object" || data === null) return null;
  if (kind === "folder" && isHandle(data)) return data;
  return kind === "drive" && "drive" in data ? (data as DriveFolder) : null;
}

const isProjectRecord = Schema.is(ProjectSchema);

/**
 * A project as it was stored. What this Fade does not know of it stays in it,
 * also when it is changed and stored again. Nothing for a format that it can't
 * read.
 */
export const projectFrom = (record: unknown): Option.Option<Project> =>
  Option.liftPredicate(isProjectRecord)(record);

/** A file to add, as its source knows it. */
export type NewPhoto = Pick<ProjectPhoto, "file" | "fileName" | "size">;

/** Where ids and times come from, so that tests can tell them. */
export interface Stamp {
  readonly id: () => string;
  readonly now: () => number;
}

const FirstName = "Untitled project";

export const createProject = (
  name: string,
  stamp: Stamp,
  exportOptions?: ExportOptions,
): Project => {
  const now = stamp.now();
  return {
    ...{ format: ProjectFormat, id: stamp.id(), createdAt: now, editedAt: now },
    ...{ name: name.trim() || FirstName, sources: [], photos: [], shown: null },
    ...(exportOptions && { exportOptions }),
  };
};

export const renameProject = (project: Project, name: string): Project => ({
  ...project,
  name: name.trim() || project.name,
});

/**
 * Adds files of a source, but for those that are there. Files that go together,
 * such as a RAW file and its JPEG, get one name also when it has to be another.
 */
export function addPhotos(
  project: Project,
  source: Source,
  files: readonly NewPhoto[],
  stamp: Stamp,
): Project {
  const known = new Set<string>();
  const taken = new Set<string>();
  /** What the files of this source are called here, by their own names. */
  const names = new Map<string, string>();
  for (const photo of project.photos) {
    const base = baseName(photo.name);
    taken.add(base);
    if (photo.source !== source.id) continue;
    known.add(photo.file);
    names.set(baseName(photo.fileName), base);
  }
  const added: ProjectPhoto[] = [];
  for (const file of files) {
    if (known.has(file.file)) continue;
    known.add(file.file);
    const own = baseName(file.fileName);
    const base = names.get(own) ?? freeName(own, taken);
    names.set(own, base);
    taken.add(base);
    const name = base + file.fileName.slice(own.length);
    added.push({ ...file, id: stamp.id(), source: source.id, name });
  }
  const isNew = !project.sources.some(({ id }) => id === source.id);
  return {
    ...project,
    sources:
      isNew && added.length > 0
        ? [...project.sources, source]
        : project.sources,
    photos: [...project.photos, ...added],
  };
}

/** Takes photos out, and the sources that nothing is left of. */
export function removePhotos(
  project: Project,
  ids: ReadonlySet<string>,
): Project {
  const photos = project.photos.filter(({ id }) => !ids.has(id));
  const used = new Set(photos.map(({ source }) => source));
  return {
    ...project,
    photos,
    sources: project.sources.filter(({ id }) => used.has(id)),
  };
}

/** Looks for the photos of a source in another folder from now on. */
export const moveSource = (project: Project, moved: Source): Project => ({
  ...project,
  sources: project.sources.map((source) =>
    source.id === moved.id ? moved : source,
  ),
});

export const photosOf = (
  { photos }: Pick<Project, "photos">,
  source: string,
): readonly ProjectPhoto[] => photos.filter((photo) => photo.source === source);

/** Files that go together count as one, as they show. */
export const countPhotos = (
  photos: ReadonlyArray<Pick<ProjectPhoto, "name">>,
): number => new Set(photos.map(({ name }) => baseName(name))).size;

/** What the edits of a photo in a project are kept under. */
export const projectKey = (project: string, photo: string): string =>
  JSON.stringify(["project", project, photo]);
