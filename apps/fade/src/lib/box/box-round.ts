import type { WriteMarksFailure } from "@shikanime-studio/images";
import type { Entry, ReadError, WriteError } from "@shikanime-studio/vfs";
import type { KeyValueStoreError } from "effect/persistence/KeyValueStore";
import type { DatabaseFailed } from "../database";
import type { EditsTooNew, EditsUnreadable } from "../edits/written-edits";
import type { Project } from "../projects/projects";
import type { Compared } from "./box-files";
import type {
  Box,
  BoxPhoto,
  Device,
  DrawFailure,
  Memory,
} from "./box-sidecars";
import { contentsOf } from "@shikanime-studio/vfs";
import { Effect, Option } from "effect";
import { stopsAll } from "../drive/folders";
import { systemStamp } from "../edits/edits";
import { baseName } from "../photos/fs";
import { projectKey } from "../projects/projects";
import { compareBox, withBoxFile, withCompared } from "./box-files";
import { sidecarName, syncSidecar } from "./box-sidecars";

/**
 * Keeps a project and its box the same: photos that people add or take out, and
 * what they do to them.
 */

export type BoxFailure =
  | ReadError
  | WriteError
  | WriteMarksFailure
  | DrawFailure
  | KeyValueStoreError
  | DatabaseFailed
  | EditsTooNew
  | EditsUnreadable;

/** One photo that could not be synced. The others are. */
export interface Problem {
  readonly name: string;
  readonly error: BoxFailure;
}

export interface Progress {
  readonly done: number;
  readonly total: number;
}

/** The project on this device. */
export interface Local<R = never> extends Device<R> {
  /** Changes it as it is by now, and answers with that. Nothing when it is gone. */
  readonly change: (
    update: (project: Project) => Project,
  ) => Effect.Effect<Option.Option<Project>, DatabaseFailed>;
  /** The file of a photo, by its id. */
  readonly read: (photo: string) => Effect.Effect<File, ReadError>;
  /** Tells it to who looks, after photos came or went. */
  readonly show: (project: Project) => Effect.Effect<void>;
  readonly progress: (now: Progress | null) => Effect.Effect<void>;
}

/** Runs for each photo, and gathers what went wrong with single ones. */
const forEachPhoto = <A, E extends BoxFailure, R>(
  photos: readonly A[],
  nameOf: (photo: A) => string,
  concurrency: number,
  run: (photo: A) => Effect.Effect<void, E, R>,
) =>
  Effect.gen(function* () {
    const problems: Problem[] = [];
    yield* Effect.forEach(
      photos,
      (photo) =>
        run(photo).pipe(
          Effect.catchIf(
            (error) => !stopsAll(error),
            (error) =>
              Effect.sync(
                () => void problems.push({ name: nameOf(photo), error }),
              ),
          ),
        ),
      { concurrency, discard: true },
    );
    return problems;
  });

/** Takes out of the box what this person took out of the project. */
const clear = Effect.fnUntraced(function* (
  { vfs }: Box,
  { leftover, known, arrived }: Compared,
  entries: readonly Entry[],
) {
  const staying = new Set(
    [...known.values(), ...arrived].map(({ name }) => baseName(name)),
  );
  const sidecars = new Set(
    leftover
      .map(({ name }) => baseName(name))
      .filter((base) => !staying.has(base))
      .map(sidecarName),
  );
  const files = entries.filter(
    ({ id, name }) =>
      sidecars.has(name) || leftover.some((file) => file.id === id),
  );
  yield* Effect.forEach(
    files,
    ({ id }) => Effect.catchTag(vfs.remove(id), "NotFound", () => Effect.void),
    { concurrency: 4, discard: true },
  );
});

/** Sends the photos that the box does not have. */
const send = Effect.fnUntraced(function* <R>(
  { vfs }: Box,
  { missing }: Compared,
  local: Local<R>,
) {
  const total = missing.size;
  if (total === 0) return [];
  let done = 0;
  yield* local.progress({ done, total });
  return yield* forEachPhoto(
    [...missing],
    ([, name]) => name,
    2,
    ([photo, name]) =>
      Effect.gen(function* () {
        // It may be in a folder that is away, and goes another time.
        const file = yield* Effect.option(local.read(photo));
        if (Option.isSome(file)) {
          const made = yield* (
            vfs
              .create({ folder: vfs.root, name, ...contentsOf(file.value) })
              // Someone was first. The next round compares them.
              .pipe(
                Effect.asSome,
                Effect.catchTag("NameTaken", () => Effect.succeedNone),
              )
          );
          if (Option.isSome(made)) {
            const { id } = made.value;
            yield* local.change((now) => withBoxFile(now, photo, id));
          }
        }
        yield* local.progress({ done: ++done, total });
      }),
  ).pipe(Effect.ensuring(local.progress(null)));
});

/** The photos that are on both sides, each with the files that go with it. */
function photosIn(project: Project, { known }: Compared): readonly BoxPhoto[] {
  const groups = new Map<string, BoxPhoto["files"]>();
  for (const { id } of project.photos) {
    const file = known.get(id);
    if (!file) continue;
    const base = baseName(file.name);
    const one = { key: projectKey(project.id, id), fileName: file.name };
    groups.set(base, [...(groups.get(base) ?? []), one]);
  }
  return Array.from(groups, ([base, files]) => ({ base, files, key: base }));
}

type RatedAs = (keys: readonly string[]) => string;

/** Those photos, under the keys that their ratings are kept by. */
const ratedPhotosIn = (
  project: Project,
  entries: readonly Entry[],
  ratedAs: RatedAs,
) =>
  photosIn(project, compareBox(project, entries)).map((photo): BoxPhoto => ({
    ...photo,
    key: ratedAs(photo.files.map(({ key }) => key)),
  }));

/** Has the TIFFs beside the photos say the same as this device. */
const syncSidecars = Effect.fnUntraced(function* <R>(
  box: Box,
  photos: readonly BoxPhoto[],
  entries: readonly Entry[],
  memory: Memory,
  local: Local<R>,
) {
  const files = new Map(
    entries.flatMap((entry) =>
      entry.kind === "file" ? [[entry.name, entry] as const] : [],
    ),
  );
  return yield* forEachPhoto(
    photos,
    ({ files }) => files[0]?.fileName ?? "",
    4,
    (photo) =>
      syncSidecar(
        ...([box, photo, files.get(sidecarName(photo.base))] as const),
        ...([memory, local] as const),
      ),
  );
});

/** What happened in a round, and whether there is nothing left to do. */
export interface Done {
  readonly problems: readonly Problem[];
  readonly isAll: boolean;
}

/** `ratedAs` tells which file of a photo the rating is kept under. */
export const syncRound = Effect.fnUntraced(function* <R>(
  box: Box,
  local: Local<R>,
  memory: Memory,
  ratedAs: RatedAs,
) {
  const { vfs, mayChange } = box;
  let entries = yield* vfs.list(vfs.root);
  let compared: Compared | undefined;
  const found = yield* local.change((now) => {
    compared = compareBox(now, entries);
    return withCompared(now, compared, systemStamp);
  });
  if (Option.isNone(found) || !compared) return null;
  const { arrived, gone, leftover, missing } = compared;
  if (arrived.length + gone.length > 0) yield* local.show(found.value);

  let problems: readonly Problem[] = [];
  if (mayChange) {
    if (leftover.length > 0) yield* clear(box, compared, entries);
    problems = yield* send(box, compared, local);
    if (missing.size > 0) entries = yield* vfs.list(vfs.root);
  }

  const now = yield* local.change((project) => project);
  if (Option.isNone(now)) return null;
  const photos = ratedPhotosIn(now.value, entries, ratedAs);
  const others = yield* syncSidecars(box, photos, entries, memory, local);
  return {
    problems: [...problems, ...others],
    isAll: problems.length === 0,
  } satisfies Done;
});
