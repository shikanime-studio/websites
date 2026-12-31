import type { FileEntry, ReadError, WriteError } from "@shikanime-studio/vfs";
import type { FnContext } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { FileItem } from "../photos/fs";
import type { Place, SourceKept } from "./place";
import type { ProjectPlace, SourceState } from "./project-place";
import type { NewPhoto, Project, ProjectPhoto, Source } from "./projects";
import { PhotoEngine } from "@shikanime-studio/images/worker";
import { projectFolders } from "@shikanime-studio/vfs/drive";
import { Root as SharedRoot } from "@shikanime-studio/vfs/server";
import { Effect, Equal, Option, Schema, Stream } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import {
  batch,
  family,
  fn,
  keepAlive,
  make,
  runtime,
} from "effect/reactivity/Atom";
import { getResult, toStream } from "effect/reactivity/AtomRegistry";
import { takeOut } from "../box/box-files";
import { forgetAgreed } from "../box/box-ratings";
import { TRANSFERT_SITE } from "../config";
import { Drives } from "../drive/drives";
import { commit, systemStamp } from "../edits/edits";
import { activeEditsAtom } from "../edits/edits-atoms";
import { EditsStore, photoKey } from "../edits/edits-store";
import { exportOptionsAtom } from "../export/export-atoms";
import { EditsEnding } from "../photos/fs";
import { galleryViewAtom } from "../photos/gallery-atoms";
import { galleryAtom, listingAtom } from "../photos/photo-atoms";
import { engineRuntime } from "../photos/photo-engine";
import { drivesAtom } from "../plugins/plugin-atoms";
import { askProject, endOnline, renameOnline } from "../sharing/ask-server";
import { Projects } from "../sharing/sharing-atoms";
import { editsSavedAtom, openPlaceAtom, selectedNameAtom } from "../ui-atoms";
import { askForFolder, isSamePlace } from "./folder-store";
import { forgetOldReleases } from "./old-releases";
import {
  addFiles,
  isInDrive,
  isProject,
  openBrowserPlace,
  openDrivePlace,
} from "./place";
import { projectFromBox } from "./project-entries";
import { isProjectPlace, openProjectPlace } from "./project-place";
import {
  addPhotos,
  createProject,
  keptOf,
  moveSource,
  photosOf,
  projectKey,
  renameProject,
  sourceOf,
} from "./projects";
import {
  changeProject,
  forgetProject,
  listProjects,
  loadCover,
  loadProject,
  saveCover,
  saveProject,
} from "./projects-store";

/** Projects: making them, opening them, and what goes in and out. */

// The store is the one of the edit session, since they must take turns.
export const projectRuntime = runtime(EditsStore.layer);

/** All projects, the one that was worked on last first. */
export const projectsAtom = make(listProjects);

export const openedProjectAtom = make((get): Project | null => {
  const place = get(openPlaceAtom);
  return isProjectPlace(place) ? place.project : null;
});

/** Whether each source of the open project can be read. */
export const sourcesAtom = make((get) =>
  Effect.gen(function* () {
    const place = get(openPlaceAtom);
    if (!isProjectPlace(place)) return [];
    yield* get.result(listingAtom(place));
    return place.sources();
  }).pipe(Effect.orElseSucceed((): readonly SourceState[] => [])),
);

/** Files of one source, and where the edits are that they have already. */
export interface Addition {
  readonly kept: SourceKept;
  readonly name: string;
  readonly files: ReadonlyArray<NewPhoto & { readonly editsKey: string }>;
  /** Whether this is all there is in it. */
  readonly isWhole: boolean;
}

/** What the user picked, before it goes in a project. */
export interface Picked {
  readonly id: string;
  readonly name: string;
  /** How many photos, as they show. */
  readonly count: number;
  /** Looked up when it is added: files that are copied are copied then. */
  readonly additions: Effect.Effect<
    readonly Addition[],
    ReadError | WriteError
  >;
}

const isWanted = ({ name }: FileEntry): boolean =>
  !name.startsWith(".") && !name.endsWith(EditsEnding);

const newPhotoOf = (entry: FileEntry) => ({
  file: entry.id,
  fileName: entry.name,
  size: entry.size,
  editsKey: photoKey({ ...entry, lastModified: entry.modifiedAt }),
});

/** The files of a place that a project would take. */
export const wantedFiles = ({ vfs }: Place) =>
  Effect.map(vfs.list(vfs.root), (entries) =>
    entries.filter(
      (entry): entry is FileEntry => entry.kind === "file" && isWanted(entry),
    ),
  );

/** Everything in a folder, of the computer or the drive. */
export const wholePlace = (place: Place) =>
  Effect.map(wantedFiles(place), (entries): readonly Addition[] =>
    isProject(place.kept) || entries.length === 0
      ? []
      : [
          {
            ...{ kept: place.kept, name: place.name, isWhole: true },
            files: entries.map(newPhotoOf),
          },
        ],
  );

/**
 * Copies files into the browser's storage. When there is no room for all, none
 * is left there.
 */
export const copiesOf = Effect.fnUntraced(function* (files: readonly File[]) {
  const place = yield* openBrowserPlace;
  const names = new Set<string>();
  yield* addFiles(place, files, (name) => names.add(name)).pipe(
    Effect.tapError(() =>
      Effect.forEach(names, (name) =>
        Effect.ignore(place.vfs.remove(name), { log: true }),
      ),
    ),
  );
  const copies = (yield* wantedFiles(place)).filter(({ name }) =>
    names.has(name),
  );
  return [
    {
      ...{ kept: "browser", name: place.name, isWhole: false },
      files: copies.map(newPhotoOf),
    },
  ] satisfies readonly Addition[];
});

/** Some of the photos that are open, with the files beside them. */
export function openPhotos(
  place: Place,
  items: readonly FileItem[],
): readonly Addition[] {
  const all = items.flatMap((item) => [item, ...item.sidecars]);
  if (!isProjectPlace(place)) {
    if (isProject(place.kept)) return [];
    const files = all.map(({ id, name, size, key }) => ({
      ...{ file: id, fileName: name, size, editsKey: key },
    }));
    return [{ kept: place.kept, name: place.name, files, isWhole: false }];
  }
  const { project } = place;
  const ids = new Set(all.map(({ id }) => id));
  return project.sources.flatMap((source) => {
    const kept = keptOf(source);
    const files = photosOf(project, source.id)
      .filter((photo) => ids.has(photo.id))
      .map(({ id, file, fileName, size }) => ({
        ...{ file, fileName, size },
        editsKey: projectKey(project.id, id),
      }));
    return kept && files.length > 0
      ? [{ kept, name: source.name, isWhole: false, files }]
      : [];
  });
}

/**
 * The edits that a photo has, also those that are not saved yet. `saved` has
 * the photos that have any.
 */
const editsNow = Effect.fnUntraced(function* (
  key: string,
  saved: ReadonlySet<string>,
  registry: AtomRegistry,
) {
  const active = registry.get(activeEditsAtom);
  if (active?.key === key) return commit(active.edits, systemStamp);
  if (!saved.has(key)) return undefined;
  const store = yield* EditsStore;
  return Option.getOrUndefined(yield* store.load(key));
});

/**
 * The project with these photos, each with a copy of the edits it has. Those
 * are saved first: a project never refers to edits that are not there.
 */
export const withAdditions = Effect.fnUntraced(function* (
  before: Project,
  additions: readonly Addition[],
  registry: AtomRegistry,
) {
  const store = yield* EditsStore;
  const saved = yield* store.keys;
  let project = before;
  for (const { kept, name, files } of additions) {
    let source: Source | undefined;
    for (const one of project.sources) {
      const known = keptOf(one);
      if (known && (yield* isSamePlace(known, kept))) source = one;
    }
    source ??= sourceOf(systemStamp.id(), name, kept);
    const known = new Set(project.photos.map(({ id }) => id));
    const keys = new Map(files.map(({ file, editsKey }) => [file, editsKey]));
    const photos = files.map(({ editsKey: _, ...file }) => file);
    project = addPhotos(project, source, photos, systemStamp);
    yield* Effect.forEach(
      project.photos.filter(({ id }) => !known.has(id)),
      Effect.fnUntraced(function* ({ id, file }: ProjectPhoto) {
        const edits = yield* editsNow(keys.get(file)!, saved, registry);
        if (edits) yield* store.save(projectKey(project.id, id), edits);
      }),
      { concurrency: 8, discard: true },
    );
  }
  return project;
});

/** Where the user is in the open project, which is saved with it. */
const whereNow = (registry: AtomRegistry) => ({
  shown: registry.get(selectedNameAtom),
  exportOptions: registry.get(exportOptionsAtom),
});

/**
 * Saves where the user is in the open project before another one takes its
 * place, as `rememberProjectAtom` waits for a moment of rest.
 */
export const leaveOpened = Effect.fnUntraced(function* (
  registry: AtomRegistry,
) {
  const opened = registry.get(openedProjectAtom);
  if (!opened) return;
  const { shown, exportOptions } = whereNow(registry);
  yield* changeProject(opened.id, (project) => ({
    ...{ ...project, exportOptions },
    // Another tab may have chosen a photo of another project since.
    shown: project.photos.some(({ name }) => name === shown)
      ? shown
      : project.shown,
  })).pipe(
    Effect.catch((error) =>
      Effect.logWarning("Could not remember the project:", error),
    ),
  );
});

const placeOf = (project: Project, registry: AtomRegistry) =>
  Effect.provideService(
    openProjectPlace(project),
    Drives,
    registry.get(drivesAtom),
  );

/** Shows a project as it is now, on the photo that was on screen. */
export const show = Effect.fnUntraced(function* (
  before: Project,
  registry: AtomRegistry,
) {
  const project = { ...before, openedAt: systemStamp.now() };
  const place = yield* placeOf(project, registry);
  yield* askForFolder(place);
  yield* Effect.catch(
    changeProject(project.id, (now) => ({
      ...now,
      openedAt: project.openedAt,
    })),
    (error) => Effect.logWarning("Could not remember the project:", error),
  );
  if (project.exportOptions) {
    registry.set(exportOptionsAtom, project.exportOptions);
  }
  // At once, so that the project before does not go to another of its photos.
  batch(() => {
    registry.set(selectedNameAtom, project.shown);
    registry.set(openPlaceAtom, place);
  });
  registry.refresh(projectsAtom);
});

/**
 * Shows the open project as it is now, after others changed it. Nothing is asked
 * and nobody is moved: that is for who clicks.
 */
export const refreshOpened = Effect.fnUntraced(function* (
  project: Project,
  registry: AtomRegistry,
) {
  const place = yield* placeOf(project, registry);
  // Another one may have been opened meanwhile.
  if (registry.get(openedProjectAtom)?.id !== project.id) return;
  const view = AsyncResult.value(registry.get(galleryViewAtom));
  batch(() => {
    // The first photo may be another one now.
    if (registry.get(selectedNameAtom) === null && Option.isSome(view)) {
      registry.set(selectedNameAtom, view.value.selectedFile?.name ?? null);
    }
    registry.set(openPlaceAtom, place);
  });
  registry.refresh(projectsAtom);
});

/** Nothing that was picked could be added. */
export class NothingPicked extends Schema.TaggedError<NothingPicked>()(
  "NothingPicked",
  {},
) {}
/** The project was deleted, or is of a newer Fade. */
export class ProjectGone extends Schema.TaggedError<ProjectGone>()(
  "ProjectGone",
  {},
) {}

const additionsOf = (picked: readonly Picked[]) =>
  Effect.map(
    Effect.forEach(picked, ({ additions }) => additions),
    (all) => all.flat(),
  );

export interface ProjectToMake {
  readonly name: string;
  readonly picked: readonly Picked[];
  /** Whether it takes the place of the photos on screen, which it is made of. */
  readonly isOfOpen: boolean;
}

/** The project that was made last, until its card has pictures. */
export const madePlaceAtom = keepAlive(make<ProjectPlace | null>(null));

/** Makes a project of what was picked. What is open stays open. */
export const createProjectAtom = projectRuntime.fn(
  Effect.fnUntraced(function* (
    { name, picked, isOfOpen }: ProjectToMake,
    { registry }: FnContext,
  ) {
    const additions = yield* additionsOf(picked);
    if (additions.length === 0) return yield* new NothingPicked();
    const project = yield* withAdditions(
      createProject(name, systemStamp, registry.get(exportOptionsAtom)),
      additions,
      registry,
    );
    yield* saveProject(project);
    if (isOfOpen) {
      const shown = registry.get(selectedNameAtom);
      const isThere = project.photos.some(({ name }) => name === shown);
      yield* show({ ...project, shown: isThere ? shown : null }, registry);
    } else {
      registry.set(madePlaceAtom, yield* placeOf(project, registry));
      registry.refresh(projectsAtom);
    }
    return project;
  }),
);

/** Adds to a project as it is by then, which another tab may have changed. */
export const addTo = (
  id: string,
  additions: readonly Addition[],
  registry: AtomRegistry,
) =>
  Effect.gen(function* () {
    while (true) {
      const before = yield* loadProject(id);
      if (Option.isNone(before)) return yield* new ProjectGone();
      const wanted = yield* withAdditions(before.value, additions, registry);
      const { sources, photos } = wanted;
      const isCurrent = (now: Project) =>
        Equal.equals(now.photos, before.value.photos);
      const after = yield* changeProject(id, (now) =>
        isCurrent(now) ? { ...now, sources, photos } : now,
      );
      if (Option.isSome(after) && Equal.equals(after.value.photos, photos)) {
        return after.value;
      }
    }
  });

/** Adds what was picked to the project that is open. */
export const addToProjectAtom = projectRuntime.fn(
  Effect.fnUntraced(function* (picked: Picked, { registry }: FnContext) {
    const opened = registry.get(openedProjectAtom);
    if (!opened) return;
    const additions = yield* additionsOf([picked]);
    if (additions.length === 0) return yield* new NothingPicked();
    const wanted = yield* addTo(opened.id, additions, registry);
    const known = new Set(opened.photos.map(({ id }) => id));
    const first = wanted.photos.find(({ id }) => !known.has(id));
    const shown = first?.name ?? registry.get(selectedNameAtom);
    yield* show({ ...wanted, shown }, registry);
  }),
);

/**
 * The project with this id, here or on the server. One that this device has
 * nothing of starts empty, and sync brings its photos.
 */
const projectOf = Effect.fnUntraced(function* (id: string) {
  const here = yield* loadProject(id);
  if (Option.isSome(here)) return here.value;
  const known = (yield* listProjects).find(({ shared }) => shared === id);
  if (known) return known;
  const online = yield* Effect.catchTags(askProject(id), {
    ProjectNotFound: () => Effect.fail(new ProjectGone()),
    NotSignedIn: () => Effect.fail(new ProjectGone()),
  });
  const project = projectFromBox(online, systemStamp);
  yield* saveProject(project);
  return project;
});

/** Opens a project. Run it in a click: the browser may want to ask. */
export const openProjectAtom = fn(
  Effect.fnUntraced(function* (id: string, { registry }: FnContext) {
    yield* leaveOpened(registry);
    const project = yield* projectOf(id);
    yield* show(project, registry);
    return project;
  }),
);

/** The person is not in this shared project, or not any more. */
export class NotShared extends Schema.TaggedError<NotShared>()(
  "NotShared",
  {},
) {}

/**
 * Opens the photos of a shared project: the project that was made of them
 * before, or a new one with its name. Answers with the project as it was.
 */
export const openSharedAtom = projectRuntime.fn(
  Effect.fnUntraced(function* (shared: string, { registry }: FnContext) {
    const isOf = (project: Project) =>
      project.shared === shared ||
      project.sources.some((source) => {
        const kept = keptOf(source);
        return kept && kept !== "browser" && isInDrive(kept)
          ? kept.shared === shared
          : false;
      });
    const before = (yield* listProjects).find(isOf);
    if (before) {
      yield* leaveOpened(registry);
      yield* show(before, registry);
      return before;
    }
    const folders = yield* projectFolders({ url: TRANSFERT_SITE });
    const folder = folders.find(({ id }) => id === shared);
    if (!folder) return yield* new NotShared();
    const { name } = folder;
    const place = yield* Effect.provideService(
      openDrivePlace({ drive: SharedRoot, shared, name }),
      Drives,
      registry.get(drivesAtom),
    );
    const additions = place ? yield* wholePlace(place) : [];
    if (additions.length === 0) return yield* new NothingPicked();
    const project = yield* withAdditions(
      createProject(name, systemStamp, registry.get(exportOptionsAtom)),
      additions,
      registry,
    );
    yield* leaveOpened(registry);
    yield* saveProject(project);
    yield* show(project, registry);
    return project;
  }),
);

/** Asks to read the open photos again. Run it in a click. */
export const askAgainAtom = fn((_: void, get) =>
  Effect.gen(function* () {
    const place = get(openPlaceAtom);
    if (!place) return;
    yield* askForFolder(place);
    get.refresh(listingAtom(place));
  }),
);

/** The folder that was picked has none of the photos. */
export class NoneFound extends Schema.TaggedError<NoneFound>()(
  "NoneFound",
  {},
) {}

/** Finds the photos of a source in the folder they are in now. */
export const moveSourceAtom = fn(
  Effect.fnUntraced(function* (
    { source, place }: { source: string; place: Place },
    { registry }: FnContext,
  ) {
    const opened = registry.get(openedProjectAtom);
    const { kept, name } = place;
    if (!opened || isProject(kept)) return;
    const there = new Map(
      (yield* wantedFiles(place)).map(({ id, size }) => [id, size]),
    );
    // A name alone does not tell: cameras begin again with the same ones.
    const isThere = photosOf(opened, source).some(
      ({ file, size }) => there.get(file) === size,
    );
    if (!isThere) return yield* new NoneFound();
    const moved = yield* changeProject(opened.id, (project) =>
      moveSource(project, sourceOf(source, name, kept)),
    );
    if (Option.isNone(moved)) return yield* new ProjectGone();
    yield* show(
      { ...moved.value, shown: registry.get(selectedNameAtom) },
      registry,
    );
  }),
);

/** Calls a project something else on this device. */
export const nameProject = Effect.fnUntraced(function* (
  id: string,
  wanted: string,
  registry: AtomRegistry,
) {
  const before = yield* loadProject(id);
  if (Option.isNone(before) || before.value.name === wanted) return;
  const after = yield* changeProject(id, (project) =>
    renameProject(project, wanted),
  );
  const place = registry.get(openPlaceAtom);
  if (isProjectPlace(place) && place.project.id === id) {
    const { name } = Option.getOrElse(after, () => place);
    const project = { ...place.project, name };
    registry.set(openPlaceAtom, { ...place, name, project });
  }
  registry.refresh(projectsAtom);
});

/** Renames it for everyone in it. */
export const renameProjectAtom = projectRuntime.fn(
  Effect.fnUntraced(function* (
    { id, name }: { id: string; name: string },
    { registry }: FnContext,
  ) {
    const project = Option.getOrNull(yield* loadProject(id));
    const online = project ? project.shared : id;
    if (online !== undefined && name.trim()) {
      yield* renameOnline(online, name.trim());
    }
    yield* nameProject(id, name, registry);
  }),
  { reactivityKeys: Projects },
);

/** Deletes the copies in the browser that no project has any more. */
const dropCopies = Effect.fnUntraced(function* (before: Project) {
  const copiesIn = ({ sources, photos }: Project) => {
    const own = new Set(
      sources.filter(({ kind }) => kind === "browser").map(({ id }) => id),
    );
    return photos
      .filter(({ source }) => own.has(source))
      .map(({ file }) => file);
  };
  const used = new Set((yield* listProjects).flatMap(copiesIn));
  const unused = copiesIn(before).filter((file) => !used.has(file));
  if (unused.length === 0) return;
  const place = yield* Effect.option(openBrowserPlace);
  if (Option.isNone(place)) return;
  const { vfs } = place.value;
  yield* Effect.forEach(unused, (file) =>
    Effect.ignore(vfs.remove(file), { log: true }),
  );
});

const dropEdits = (project: Project, photos: Iterable<string>) =>
  Effect.gen(function* () {
    const store = yield* EditsStore;
    yield* Effect.forEach(photos, (id) =>
      store.remove(projectKey(project.id, id)),
    );
  });

/** Drops what only photos had that are no longer in a project. */
export const dropGone = Effect.fnUntraced(function* (before: Project) {
  const after = yield* loadProject(before.id);
  if (Option.isNone(after)) return;
  const still = new Set(after.value.photos.map(({ id }) => id));
  const gone = before.photos.filter(({ id }) => !still.has(id));
  if (gone.length === 0) return;
  yield* dropEdits(
    before,
    gone.map(({ id }) => id),
  );
  yield* dropCopies(before);
});

/** Takes photos out of the open project, with the edits they have in it. */
export const removeFromProjectAtom = projectRuntime.fn(
  Effect.fnUntraced(function* (
    items: readonly FileItem[],
    { registry }: FnContext,
  ) {
    const opened = registry.get(openedProjectAtom);
    if (!opened) return;
    const ids = new Set(
      items.flatMap((item) => [item, ...item.sidecars]).map(({ id }) => id),
    );
    const names = new Set(items.map(({ name }) => name));
    const { files, selectedIndex } = yield* getResult(
      registry,
      galleryViewAtom,
    );
    const rest = [
      ...files.slice(selectedIndex),
      ...files.slice(0, selectedIndex).reverse(),
    ];
    const shown = rest.find(({ name }) => !names.has(name))?.name ?? null;
    const after = yield* changeProject(opened.id, (project) =>
      takeOut(project, ids),
    );
    if (Option.isNone(after)) return yield* new ProjectGone();
    yield* show({ ...after.value, shown }, registry);
    yield* dropEdits(opened, ids);
    yield* dropCopies(opened);
  }),
);

/**
 * Deletes a project and its edits, or leaves one of someone else. The photos
 * stay where they are, but for those that only the project had.
 */
export const deleteProjectAtom = projectRuntime.fn(
  Effect.fnUntraced(function* (id: string, { registry }: FnContext) {
    const project = yield* loadProject(id);
    if (registry.get(openedProjectAtom)?.id === id) {
      registry.set(openPlaceAtom, null);
      registry.set(selectedNameAtom, null);
    }
    const online = Option.isSome(project) ? project.value.shared : id;
    if (online !== undefined) yield* endOnline(online);
    yield* forgetProject(id);
    yield* Effect.catch(forgetOldReleases(id), (error) =>
      Effect.logWarning("Could not delete its old releases:", error),
    );
    yield* Effect.catch(forgetAgreed(id), (error) =>
      Effect.logWarning("Could not forget its ratings:", error),
    );
    registry.refresh(projectsAtom);
    if (Option.isNone(project)) return;
    const { photos } = project.value;
    yield* dropEdits(
      project.value,
      photos.map((photo) => photo.id),
    );
    yield* dropCopies(project.value);
  }),
  { reactivityKeys: Projects },
);

/** Changes in a row are kept together. */
const RestDelay = "1 second";

/** Remembers where the user is in the project, while something mounts this. */
export const rememberProjectAtom = make((get) =>
  Effect.gen(function* () {
    const { registry } = get;
    let saved = registry.get(editsSavedAtom);
    const changes = Stream.mergeAll<unknown, never, never>(
      [
        toStream(registry, selectedNameAtom),
        toStream(registry, exportOptionsAtom),
        toStream(registry, editsSavedAtom),
      ],
      { concurrency: "unbounded" },
    );
    yield* changes.pipe(
      Stream.debounce(RestDelay),
      Stream.runForEach(() =>
        Effect.gen(function* () {
          const opened = registry.get(openedProjectAtom);
          const count = registry.get(editsSavedAtom);
          const isEdited = count !== saved;
          saved = count;
          if (!opened) return;
          const where = whereNow(registry);
          yield* changeProject(opened.id, (project) => ({
            ...{ ...project, ...where },
            editedAt: isEdited ? Date.now() : project.editedAt,
          }));
          if (isEdited) registry.refresh(projectsAtom);
        }).pipe(
          Effect.catch((error) =>
            Effect.logWarning("Could not remember the project:", error),
          ),
        ),
      ),
    );
  }),
);

/** How many photos a card shows, and how large. */
const CoverPhotos = 3;
const CoverLongEdge = 720;

/** Another one each time that a cover is made. */
const coversMadeAtom = keepAlive(make(0));

/**
 * Makes the pictures on the card of a project. They are kept, since the photos
 * may not be readable when the card is shown.
 */
const makeCover = Effect.fnUntraced(
  function* (
    project: Project,
    files: readonly FileItem[],
    registry: AtomRegistry,
  ) {
    const covers = files
      .filter(({ mimeType }) => mimeType?.startsWith("image/"))
      .slice(0, CoverPhotos);
    const photos = covers.map(({ id }) => id);
    const before = yield* loadCover(project.id);
    if (before?.photos.join() === photos.join() || photos.length === 0) return;
    const engine = yield* PhotoEngine;
    const pictures = yield* Effect.forEach(covers, ({ read, mimeType }) =>
      Effect.flatMap(read, (file) =>
        engine.thumbnail({ file, mimeType }, CoverLongEdge),
      ).pipe(Effect.option),
    );
    yield* saveCover(project.id, {
      photos,
      pictures: pictures.flatMap((picture) => Option.toArray(picture)),
    });
    registry.update(coversMadeAtom, (count) => count + 1);
  },
  Effect.catch((error) =>
    Effect.logWarning("Could not make the cover:", error),
  ),
);

export const makeCoverAtom = engineRuntime.atom((get) =>
  Effect.gen(function* () {
    const project = get(openedProjectAtom);
    const { files } = yield* get.result(galleryViewAtom);
    if (project) yield* makeCover(project, files, get.registry);
  }),
);

/** The same for a project that was made and not opened. */
export const makeMadeCoverAtom = engineRuntime.atom((get) =>
  Effect.gen(function* () {
    const place = get(madePlaceAtom);
    if (!place) return;
    const files = yield* get.result(galleryAtom(place));
    yield* makeCover(place.project, files, get.registry);
  }),
);

/** The addresses of the pictures on a card, while it is on screen. */
export const coverAtom = family((id: string) =>
  make((get) =>
    Effect.gen(function* () {
      get(coversMadeAtom);
      const cover = yield* loadCover(id);
      return yield* Effect.acquireRelease(
        Effect.sync(() =>
          (cover?.pictures ?? []).map((one) => URL.createObjectURL(one)),
        ),
        (urls) =>
          Effect.sync(() => {
            for (const url of urls) URL.revokeObjectURL(url);
          }),
      );
    }).pipe(Effect.orElseSucceed((): readonly string[] => [])),
  ),
);
