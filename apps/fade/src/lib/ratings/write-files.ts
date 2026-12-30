import type {
  Change,
  Marks,
  WriteMarksFailure,
} from "@shikanime-studio/images";
import type { ReadError, Vfs, WriteError } from "@shikanime-studio/vfs";
import type { Result } from "effect";
import type { FileItem } from "../photos/fs";
import type { ProjectPlace } from "../projects/project-place";
import type { Rating, RatingChange } from "./ratings";
import {
  changed,
  newSidecar,
  rateJpeg,
  rateSidecar,
} from "@shikanime-studio/images";
import { contentsOf, Unavailable } from "@shikanime-studio/vfs";
import { Effect, Schema } from "effect";
import { baseName, isSidecar, SidecarEnding } from "../photos/fs";
import { isHandle } from "../projects/place";
import { keptOf } from "../projects/projects";

/**
 * Writes ratings where other photo apps look for them: into a JPEG, and into the
 * `.xmp` file beside a RAW, which itself is never changed.
 */

/** A file did not hold what was written, and has what it had before. */
export class PutBack extends Schema.TaggedError<PutBack>()("PutBack", {}) {}

export type WriteFailure = ReadError | WriteError | WriteMarksFailure | PutBack;

type Files = typeof Vfs.Service;
type Plan = (
  bytes: Uint8Array,
  change: Marks,
) => Result.Result<Change | null, WriteMarksFailure>;

const Raw = /^image\/x-/;
const isRaw = ({ mimeType }: FileItem): boolean => Raw.test(mimeType ?? "");
const isJpeg = ({ mimeType }: FileItem): boolean => mimeType === "image/jpeg";
const filesOf = (item: FileItem): readonly FileItem[] => [
  item,
  ...item.sidecars,
];

/** The folder of the photo, as the browser knows it, or its own storage. */
export const homeOf = (place: ProjectPlace, item: FileItem) => {
  const origin = place.originOf(item.id);
  const kept = origin && keptOf(origin.source);
  return kept === "browser" || isHandle(kept) ? { kept, origin } : null;
};

/** Whether other apps would find its rating. Else it stays in Fade. */
export const hasFileFor = (place: ProjectPlace, item: FileItem): boolean =>
  homeOf(place, item) !== null &&
  filesOf(item).some((file) => isJpeg(file) || isRaw(file));

const bytesOf = (vfs: Files, id: string) =>
  Effect.flatMap(vfs.file(id), (file) =>
    Effect.tryPromise({
      try: () => file.bytes(),
      catch: (cause) => new Unavailable({ message: String(cause) }),
    }),
  );

const isEqual = (one: Uint8Array, other: Uint8Array): boolean =>
  one.length === other.length && one.every((byte, i) => byte === other[i]);

/**
 * Changes a file, then reads all of it again. Where a single byte is not as it
 * should be, the file gets back what it had. Nothing can stop this half way.
 */
const writeInto = (vfs: Files, id: string, change: Marks, plan: Plan) =>
  Effect.gen(function* () {
    const entry = yield* vfs.stat(id);
    const before = yield* bytesOf(vfs, id);
    if (entry.kind === "folder") return;
    const how = yield* Effect.fromResult(plan(before, change));
    if (how === null) return;
    const expected = changed(before, how);
    const { revision } = yield* vfs.patch(id, { ...how, over: entry.revision });
    const isRight = yield* Effect.map(bytesOf(vfs, id), (after) =>
      isEqual(after, expected),
    ).pipe(
      Effect.catch((error) =>
        Effect.as(Effect.logWarning("Could not read it again:", error), false),
      ),
    );
    if (isRight) return;
    // Unless another app wrote it in this moment: that is not for Fade to undo.
    const old = { ...contentsOf(new Blob([before])), over: revision };
    yield* vfs.replace(id, old);
    return yield* new PutBack();
  }).pipe(Effect.uninterruptible);

/** Those that Fade made since the folder was listed, by its photos. */
const madeHere = new WeakMap<FileItem, string>();

const writeBeside = Effect.fnUntraced(function* (
  place: ProjectPlace,
  item: FileItem,
  change: RatingChange,
  rating: Rating,
) {
  const origin = place.originOf(item.id);
  if (!origin) return;
  const { vfs, fileName } = origin;
  const listed = item.sidecars.find(isSidecar);
  const known =
    (listed && place.originOf(listed.id)?.file) ?? madeHere.get(item);
  if (known !== undefined) {
    return yield* writeInto(vfs, known, change, rateSidecar);
  }
  if (!filesOf(item).some(isRaw)) return;
  const name = `${baseName(fileName)}${SidecarEnding}`;
  const bytes = yield* Effect.fromResult(newSidecar(rating));
  const made = yield* vfs
    .create({ folder: vfs.root, name, ...contentsOf(new Blob([bytes])) })
    .pipe(
      Effect.map(({ id }) => ({ id, isNew: true })),
      // Another app was first.
      Effect.catchTag("NameTaken", (error) =>
        Effect.flatMap(vfs.list(vfs.root), (entries) => {
          const there = entries.find(
            (entry) => entry.name.toLowerCase() === name.toLowerCase(),
          );
          return there?.kind === "file"
            ? Effect.succeed({ id: there.id, isNew: false })
            : Effect.fail(error);
        }),
      ),
    );
  madeHere.set(item, made.id);
  if (!made.isNew) yield* writeInto(vfs, made.id, change, rateSidecar);
});

/**
 * Writes what changed of the rating of a photo into its files. `rating` is all
 * of it, for a file that Fade has to make.
 */
export const writeRating = Effect.fnUntraced(function* (
  place: ProjectPlace,
  item: FileItem,
  change: RatingChange,
  rating: Rating,
): Effect.fn.Return<void, WriteFailure> {
  yield* Effect.forEach(
    filesOf(item).filter(isJpeg),
    ({ id }) => {
      const origin = place.originOf(id);
      return origin
        ? writeInto(origin.vfs, origin.file, change, rateJpeg)
        : Effect.void;
    },
    { discard: true },
  );
  yield* writeBeside(place, item, change, rating);
});
