import type { Entry, FileEntry } from "@shikanime-studio/vfs";
import type { DriveFolder } from "../projects/place";
import type { Project, ProjectPhoto, Stamp } from "../projects/projects";
import { freeName } from "@shikanime-studio/vfs";
import { Root } from "@shikanime-studio/vfs/server";
import { baseName, EditsEnding, isSidecar } from "../photos/fs";
import { BoxKind, isInDrive, plainName } from "../projects/place";
import {
  addPhotos,
  keptOf,
  removePhotos,
  sourceOf,
} from "../projects/projects";

/**
 * The photos of a project, and the files in its box in Boites, which everyone in
 * the project opens. Nothing here touches either of them: it only tells what is
 * the same photo, and what each side does not have.
 */

/** The box has the id that the project has on the server. */
export const boxIdOf = ({ id, shared }: Pick<Project, "id" | "shared">) =>
  shared ?? id;

/** All that a box holds is in one folder. */
export const boxFolder = (box: string, name: string): DriveFolder => ({
  ...{ kind: BoxKind, drive: Root, shared: box, name },
});

const isPhotoFile = (entry: Entry): entry is FileEntry =>
  entry.kind === "file" &&
  !isSidecar(entry) &&
  !entry.name.startsWith(".") &&
  !entry.name.endsWith(EditsEnding);

/** The photos of a project that come from its box, and are nowhere else. */
const boxSourcesOf = (project: Project): ReadonlySet<string> =>
  new Set(
    project.sources.flatMap((source) => {
      const kept = keptOf(source);
      return kept &&
        kept !== "browser" &&
        isInDrive(kept) &&
        kept.shared === boxIdOf(project)
        ? [source.id]
        : [];
    }),
  );

/** What the box calls the file of a photo, for those that it has. */
const linksOf = (project: Project): ReadonlyMap<string, string> => {
  const own = boxSourcesOf(project);
  return new Map(
    project.photos.flatMap(({ id, source, file, box }) => {
      const link = own.has(source) ? file : box;
      return link === undefined ? [] : [[id, link] as const];
    }),
  );
};

/** What to call each photo in the box, where files that go together stay so. */
function namesFor(
  photos: readonly ProjectPhoto[],
  known: ReadonlyMap<string, FileEntry>,
  files: readonly FileEntry[],
): ReadonlyMap<string, string> {
  const bases = new Map<string, string>();
  for (const photo of photos) {
    const file = known.get(photo.id);
    if (file) bases.set(baseName(photo.name), baseName(file.name));
  }
  const taken = new Set(files.map(({ name }) => baseName(name)));
  return new Map(
    photos.flatMap(({ id, name }) => {
      if (known.has(id)) return [];
      const own = baseName(name);
      const plain = plainName(name);
      const base = bases.get(own) ?? freeName(baseName(plain), taken);
      bases.set(own, base);
      taken.add(base);
      return [[id, base + plain.slice(baseName(plain).length)] as const];
    }),
  );
}

/**
 * Which photos go, of those that the box lost. When it lost all, it may have been
 * emptied, or be another: what this device has itself stays, and is sent again.
 */
function goneOf(
  project: Project,
  lost: readonly ProjectPhoto[],
  isAll: boolean,
): readonly string[] {
  const onlyThere = boxSourcesOf(project);
  return lost
    .filter(({ source }) => !isAll || onlyThere.has(source))
    .map(({ id }) => id);
}

/** How a project and its box compare. */
export interface Compared {
  /** The file in the box of each photo that is there, by the photo's id. */
  readonly known: ReadonlyMap<string, FileEntry>;
  /** What others added. */
  readonly arrived: readonly FileEntry[];
  /** Photos that others took out. */
  readonly gone: readonly string[];
  /** The photos that the box does not have, and what to call them there. */
  readonly missing: ReadonlyMap<string, string>;
  /** Files of photos that this person took out, and the box still has. */
  readonly leftover: readonly FileEntry[];
}

export function compareBox(
  project: Project,
  entries: readonly Entry[],
): Compared {
  const removed = new Set(project.removed ?? []);
  const all = entries.filter(isPhotoFile);
  const files = all.filter(({ id }) => !removed.has(id));
  const byId = new Map(files.map((file) => [file.id, file]));
  const photos = project.photos.filter((photo) => !isSidecar(photo));
  const known = new Map<string, FileEntry>();
  const lost: ProjectPhoto[] = [];
  const links = linksOf(project);
  for (const photo of photos) {
    const link = links.get(photo.id);
    const file = link === undefined ? undefined : byId.get(link);
    if (file) known.set(photo.id, file);
    else if (link !== undefined) lost.push(photo);
  }
  const claimed = new Set(Array.from(known.values(), ({ id }) => id));
  const free = files.filter(({ id }) => !claimed.has(id));
  // An answer got lost, or a link of the photo was never kept.
  for (const { id, name, size } of photos) {
    if (known.has(id) || links.has(id)) continue;
    const same = free.find(
      (file) =>
        !claimed.has(file.id) &&
        file.size === size &&
        file.name === plainName(name),
    );
    if (!same) continue;
    known.set(id, same);
    claimed.add(same.id);
  }
  const gone = goneOf(project, lost, known.size === 0);
  const staying = photos.filter(({ id }) => !gone.includes(id));
  return {
    ...{ known, gone },
    arrived: files.filter(({ id }) => !claimed.has(id)),
    missing: namesFor(staying, known, files),
    leftover: all.filter(({ id }) => removed.has(id)),
  };
}

/** The project after this, as it is by then. */
export function withCompared(
  project: Project,
  { known, arrived, gone, leftover }: Compared,
  stamp: Stamp,
): Project {
  const box = boxIdOf(project);
  const own = boxSourcesOf(project);
  const source =
    project.sources.find(({ id }) => own.has(id)) ??
    sourceOf(stamp.id(), project.name, boxFolder(box, project.name));
  const still = new Set(leftover.map(({ id }) => id));
  const { removed: before = [], ...linked } = removePhotos(
    {
      ...project,
      photos: project.photos.map((photo) => {
        const file = known.get(photo.id);
        return !file || own.has(photo.source) || photo.box === file.id
          ? photo
          : { ...photo, box: file.id };
      }),
    },
    new Set(gone),
  );
  const removed = before.filter((id) => still.has(id));
  return addPhotos(
    { ...linked, ...(removed.length > 0 && { removed }) },
    source,
    arrived.map(({ id, name, size }) => ({ file: id, fileName: name, size })),
    stamp,
  );
}

/** Notes that the box has a photo now. */
export const withBoxFile = (
  project: Project,
  photo: string,
  box: string,
): Project => ({
  ...project,
  photos: project.photos.map((one) =>
    one.id === photo ? { ...one, box } : one,
  ),
});

/** Takes photos out, and remembers which files of the box those were. */
export function takeOut(project: Project, ids: ReadonlySet<string>): Project {
  const files = [...linksOf(project)].flatMap(([id, file]) =>
    ids.has(id) ? [file] : [],
  );
  const after = removePhotos(project, ids);
  return files.length > 0
    ? { ...after, removed: [...(project.removed ?? []), ...files] }
    : after;
}
