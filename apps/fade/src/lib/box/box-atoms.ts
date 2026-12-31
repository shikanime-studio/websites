import type {
  FilesAway,
  FilesNotAllowed,
  NoRoomForFiles,
  ProjectNotFound,
} from "@shikanime-studio/fade-sdk/project";
import type { GivenRole } from "@shikanime-studio/fade-sdk/roles";
import type { PhotoReader } from "@shikanime-studio/images/reader";
import type { NotSignedIn } from "@shikanime-studio/sdk/session";
import type { FnContext } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { DatabaseFailed } from "../database";
import type { FileItem } from "../photos/fs";
import type { ProjectPlace } from "../projects/project-place";
import type { Project } from "../projects/projects";
import type { Rating } from "../ratings/ratings";
import type { BoxFailure, Local, Problem, Progress } from "./box-round";
import type { Memory } from "./box-sidecars";
import { mayInProject } from "@shikanime-studio/fade-sdk/roles";
import { browserTurn, NotFound } from "@shikanime-studio/vfs";
import { Clock, Effect, Layer, Option, Semaphore, Stream } from "effect";
import { keepAlive, make, runtime } from "effect/reactivity/Atom";
import { getResult, toStream } from "effect/reactivity/AtomRegistry";
import { call } from "../../rpc/client";
import { accessAtom, boitesAtom, connectDrive } from "../drive/drive-atoms";
import { projectDrive } from "../drive/drives";
import { EditsStore } from "../edits/edits-store";
import { editsHere, takeEdits } from "../edits/exchange-edits";
import { storedAtom } from "../edits/stored-atoms";
import { editedKeysAtom } from "../library/edited-atoms";
import { galleryAtom } from "../photos/photo-atoms";
import { photoReaderLayer } from "../photos/photo-engine";
import {
  dropGone,
  nameProject,
  openedProjectAtom,
  ProjectGone,
  projectRuntime,
  refreshOpened,
} from "../projects/project-atoms";
import { isProjectPlace } from "../projects/project-place";
import { changeProject } from "../projects/projects-store";
import { findingAtom } from "../ratings/found-atoms";
import {
  keptRatingsAtom,
  ratingAtom,
  ratingsAtom,
} from "../ratings/ratings-atoms";
import { takeRatingsAtom } from "../ratings/writing-atoms";
import { askProject, heard, makeOnline } from "../sharing/ask-server";
import { Projects } from "../sharing/sharing-atoms";
import { openPlaceAtom } from "../ui-atoms";
import { boxIdOf } from "./box-files";
import { loadAgreed, saveAgreed } from "./box-ratings";
import { syncRound } from "./box-round";
import { drawForBox } from "./draw-for-box";

/** Sync of the open project with its box in Boites. */

/** Why nothing got through at all. */
export type BoxStopped =
  | BoxFailure
  | NotSignedIn
  | ProjectNotFound
  | FilesNotAllowed
  | NoRoomForFiles
  | FilesAway;

export interface BoxState {
  /** Whether both sides were the same at least once. */
  readonly isSynced: boolean;
  /** How many photos are on their way, until all of them are there. */
  readonly sending: Progress | null;
  /** Single photos that it could not do. */
  readonly problems: readonly Problem[];
  readonly stopped: BoxStopped | null;
}

const NotYet: BoxState = {
  ...{ isSynced: false, sending: null, problems: [], stopped: null },
};

export const boxStateAtom = keepAlive(make(NotYet));

/** The project that is synced, by its id, and the box that it is synced with. */
const syncedAtom = make((get) => {
  const project = get(openedProjectAtom);
  return project?.sync === "on"
    ? JSON.stringify([project.id, boxIdOf(project)])
    : null;
});

/** For what others did, since nothing calls this page. */
const RoundDelay = "30 seconds";
/** Several changes in a row go together. */
const Rest = "1 second";
/** Somebody's role changes seldom. */
const RoleLasts = 5 * 60_000;

/** Nobody looks at a page that is hidden. */
const whenVisible = Effect.suspend(() =>
  document.visibilityState === "visible"
    ? Effect.void
    : Stream.fromEventListener(document, "visibilitychange").pipe(
        Stream.filter(() => document.visibilityState === "visible"),
        Stream.runHead,
        Effect.asVoid,
      ),
);

/** The file of a photo by its key. It is away while its folder is. */
const itemIn = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  place: ProjectPlace | null,
  key: string,
) {
  const items = place ? yield* getResult(registry, galleryAtom(place)) : [];
  const photo = items
    .flatMap((item) => [item, ...item.sidecars])
    .find((item) => item.key === key);
  return photo ?? (yield* new NotFound({ id: key }));
});

/** What this device has of a project, for as long as it is open. */
const localOf = (
  id: string,
  registry: AtomRegistry,
  progress: Local["progress"],
): Local<EditsStore | PhotoReader> => {
  const placeNow = Effect.sync(() => {
    const place = registry.get(openPlaceAtom);
    return isProjectPlace(place) && place.project.id === id ? place : null;
  });
  // Each takes the graphics card for a while, and room in memory.
  const oneByOne = Semaphore.makeUnsafe(1).withPermits(1);
  return {
    progress,
    change: (update) => changeProject(id, update),
    read: (photo) =>
      Effect.flatMap(placeNow, (place) =>
        place ? place.vfs.file(photo) : Effect.interrupt,
      ),
    show: (project) => refreshOpened(project, registry),
    edits: (key) => editsHere(key, registry),
    takeEdits: (key, theirs) => takeEdits(key, theirs, registry),
    rating: (key) => Effect.sync(() => registry.get(ratingAtom(key))),
    takeRating: (key, change) =>
      Effect.sync(() =>
        registry.set(takeRatingsAtom, new Map([[key, change]])),
      ),
    draw: (key, edits, notes) =>
      Effect.flatMap(placeNow, (place) => itemIn(registry, place, key)).pipe(
        Effect.flatMap((photo) => drawForBox(registry, photo, edits, notes)),
        oneByOne,
      ),
  };
};

/** Waits for a change here, or until it is time to look what others did. */
const untilNext = (registry: AtomRegistry, edits: number, rated: object) =>
  Effect.raceFirst(
    Effect.andThen(Effect.sleep(RoundDelay), whenVisible),
    Stream.merge(
      Stream.filter(
        toStream(registry, storedAtom),
        ({ count }) => count !== edits,
      ),
      Stream.filter(toStream(registry, ratingsAtom), (now) => now !== rated),
    ).pipe(Stream.debounce(Rest), Stream.runHead, Effect.asVoid),
  );

/** Asks Fade's server, which knows more than Boites, why it was refused. */
const askWhy = (project: string) =>
  heard(call((fade) => fade("openFiles", { project })));

/**
 * Whether this person may change the project, asked again now and then. By that
 * `onName` hears what its owner calls it.
 */
const mayChangeIn = (
  project: string,
  onName: (name: string) => Effect.Effect<void, DatabaseFailed>,
) => {
  let known: { readonly may: boolean; readonly until: number } | null = null;
  return {
    forget: () => {
      known = null;
    },
    now: Effect.gen(function* () {
      const now = yield* Clock.currentTimeMillis;
      if (known && known.until > now) return known.may;
      const { role, name } = yield* askProject(project);
      const may = mayInProject(role, { photo: ["edit"] });
      known = { may, until: now + RoleLasts };
      yield* onName(name);
      return may;
    }),
  };
};

/** Has the project be on the server, and the files of its owner in Boites. */
const putOnline = Effect.fnUntraced(function* (
  project: Project,
  registry: AtomRegistry,
) {
  const id = boxIdOf(project);
  const boites = registry.get(boitesAtom);
  // First, as a browser lets nobody open a window long after a click.
  if (project.shared === undefined) {
    if (boites) yield* connectDrive(boites, registry);
  } else {
    const isThere = yield* askProject(id).pipe(
      Effect.as(true),
      Effect.catchTag("ProjectNotFound", () => Effect.succeed(false)),
    );
    if (isThere) return;
  }
  yield* makeOnline({ id, name: project.name });
});

const hasOthers = (
  before: ReadonlyMap<string, Rating>,
  now: ReadonlyMap<string, Rating>,
): boolean =>
  before.size !== now.size ||
  [...now].some(([key, rating]) => before.get(key) !== rating);

/** Everything that a round needs, for as long as one project is open. */
interface Syncing {
  readonly project: string;
  /** The id of its box. */
  readonly box: string;
  readonly registry: AtomRegistry;
  readonly memory: Memory;
  readonly local: Local<EditsStore | PhotoReader>;
  readonly role: ReturnType<typeof mayChangeIn>;
}

const changeState = (registry: AtomRegistry, part: Partial<BoxState>) =>
  Effect.sync(() =>
    registry.update(boxStateAtom, (state) => ({ ...state, ...part })),
  );

/** Which of the files of a photo its rating is kept under, by their keys. */
function ratedAsIn(items: readonly FileItem[]) {
  const shown = new Map(
    items.flatMap((item) =>
      [item, ...item.sidecars].map(({ key }) => [key, item.key] as const),
    ),
  );
  return (keys: readonly string[]): string => {
    const known = keys.find((key) => shown.has(key)) ?? keys[0] ?? "";
    return shown.get(known) ?? known;
  };
}

/** Has the project and its box be the same, and this page show what came. */
const roundOf = Effect.fnUntraced(function* (syncing: Syncing) {
  const { project, box, registry, memory, local, role } = syncing;
  const place = registry.get(openPlaceAtom);
  if (!isProjectPlace(place)) return;
  const mayChange = yield* role.now;
  const vfs = yield* projectDrive(box).files;
  // What the files say of the photos has to be known before it is compared.
  const items = yield* getResult(registry, galleryAtom(place));
  yield* Effect.all([
    getResult(registry, findingAtom),
    getResult(registry, keptRatingsAtom),
  ]);
  const before = registry.get(openedProjectAtom);
  const agreed = new Map(memory.agreed);
  const { count } = registry.get(storedAtom);
  const here = { id: box, vfs, mayChange };
  const done = yield* syncRound(here, local, memory, ratedAsIn(items));
  if (registry.get(storedAtom).count !== count) {
    registry.set(editedKeysAtom, "again");
  }
  if (hasOthers(agreed, memory.agreed)) {
    yield* saveAgreed(project, memory.agreed);
  }
  if (before) yield* dropGone(before);
  if (!done) return;
  const { problems } = done;
  yield* changeState(registry, { problems, stopped: null, isSynced: true });
});

/** The same, which tells why it stopped instead of failing. */
const toldRound = (syncing: Syncing) =>
  roundOf(syncing).pipe(
    Effect.catchTag("Denied", (denied) =>
      Effect.andThen(askWhy(syncing.box), Effect.fail(denied)),
    ),
    Effect.tapError(() => Effect.sync(syncing.role.forget)),
    Effect.catch((stopped) =>
      Effect.andThen(
        Effect.logWarning("The project is not synced:", stopped),
        changeState(syncing.registry, { stopped }),
      ),
    ),
  );

const startSyncing = Effect.fnUntraced(function* (
  opened: Project,
  registry: AtomRegistry,
) {
  const project = opened.id;
  const box = boxIdOf(opened);
  const memory: Memory = {
    same: new Map(),
    agreed: new Map(yield* loadAgreed(project)),
  };
  const local = localOf(project, registry, (sending) =>
    changeState(registry, { sending }),
  );
  const role = mayChangeIn(box, (name) => nameProject(project, name, registry));
  return { project, box, registry, memory, local, role } satisfies Syncing;
});

/** The same store and reader as everywhere, by their layers. */
const boxRuntime = runtime(Layer.merge(EditsStore.layer, photoReaderLayer));

/** Keeps the open project and its box the same, while something mounts this. */
export const syncBoxAtom = boxRuntime.atom((get) => {
  const synced = get(syncedAtom);
  get(accessAtom);
  const { registry } = get;
  return Effect.gen(function* () {
    // The page is being drawn when this starts, and must not change meanwhile.
    yield* Effect.yieldNow;
    registry.set(boxStateAtom, NotYet);
    const project = registry.get(openedProjectAtom);
    if (synced === null || !project) return;
    const syncing = yield* startSyncing(project, registry);
    const turn = browserTurn(`fade-box-${syncing.box}`);
    for (;;) {
      const { count } = registry.get(storedAtom);
      const rated = registry.get(ratingsAtom);
      yield* turn(toldRound(syncing));
      yield* untilNext(registry, count, rated);
    }
  }).pipe(
    Effect.catch((error) =>
      Effect.logWarning("The project does not sync:", error),
    ),
  );
});

const keepSync = Effect.fnUntraced(function* (
  id: string,
  sync: NonNullable<Project["sync"]>,
  registry: AtomRegistry,
) {
  const after = yield* changeProject(id, (project) => ({
    ...project,
    ...(sync === "on" && { shared: boxIdOf(project) }),
    sync,
  }));
  if (Option.isNone(after)) return yield* new ProjectGone();
  yield* refreshOpened(after.value, registry);
});

/** Run it in a click: Boites may ask in a window of its own. */
const turnOn = Effect.fnUntraced(function* (
  opened: Project,
  registry: AtomRegistry,
) {
  yield* putOnline(opened, registry);
  yield* keepSync(opened.id, "on", registry);
});

/** Turns sync of the open project on or off. What is in the box stays there. */
export const setSyncAtom = projectRuntime.fn(
  Effect.fnUntraced(function* (isOn: boolean, { registry }: FnContext) {
    const opened = registry.get(openedProjectAtom);
    if (!opened) return;
    yield* isOn
      ? turnOn(opened, registry)
      : keepSync(opened.id, "paused", registry);
  }),
  { reactivityKeys: Projects },
);

export interface Invited {
  readonly email: string;
  readonly role: GivenRole;
}

/** Invites someone to the open project, which they need its photos for. */
export const inviteAtom = projectRuntime.fn(
  Effect.fnUntraced(function* (who: Invited, { registry }: FnContext) {
    const opened = registry.get(openedProjectAtom);
    if (!opened) return;
    if (opened.sync !== "on") yield* turnOn(opened, registry);
    const project = boxIdOf(opened);
    yield* heard(call((fade) => fade("invite", { project, ...who })));
  }),
  { reactivityKeys: Projects },
);
