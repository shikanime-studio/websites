import type { Change } from "@shikanime-studio/images";
import type { Vfs } from "@shikanime-studio/vfs";
import type { Result } from "effect";
import { changed, changeTiffNotes } from "@shikanime-studio/images";
import { contentsOf, NotFound, Unavailable } from "@shikanime-studio/vfs";
import { Effect, Schema } from "effect";

/** A file did not hold what was written, and has what it had before. */
export class PutBack extends Schema.TaggedError<PutBack>()("PutBack", {}) {}

type Files = typeof Vfs.Service;

/** What to change, by what the file holds now. Nothing where all is right. */
export type Plan<E> = (bytes: Uint8Array) => Result.Result<Change | null, E>;

const bytesIn = (file: Blob) =>
  Effect.tryPromise({
    try: () => file.bytes(),
    catch: (cause) => new Unavailable({ message: String(cause) }),
  });

const bytesOf = (vfs: Files, id: string) =>
  Effect.flatMap(vfs.file(id), bytesIn);

export const isEqual = (one: Uint8Array, other: Uint8Array): boolean =>
  one.length === other.length && one.every((byte, i) => byte === other[i]);

/**
 * Changes a file, then reads all of it again. Where a single byte is not as it
 * should be, the file gets back what it had. Nothing can stop this half way.
 */
export const changeFile = <E>(vfs: Files, id: string, plan: Plan<E>) =>
  Effect.gen(function* () {
    const entry = yield* vfs.stat(id);
    const before = yield* bytesOf(vfs, id);
    if (entry.kind === "folder") return;
    const how = yield* Effect.fromResult(plan(before));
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

/** Which state of the file is there now, so that no other is written over. */
export const revisionOf = Effect.fnUntraced(function* (vfs: Files, id: string) {
  const entry = yield* vfs.stat(id);
  if (entry.kind === "folder") return yield* new NotFound({ id });
  return entry.revision;
});

/** What takes a change back, by what the file held before. */
const undoing = Effect.fnUntraced(function* (
  file: File,
  { offset, length, bytes }: Change,
) {
  const old = yield* bytesIn(file.slice(offset, offset + length));
  const undo: Change = { offset, length: bytes.length, bytes: old };
  return undo;
});

/**
 * Changes the notes of a TIFF, then reads them again. A TIFF is large, so the
 * picture is neither read nor written. Where the notes are not as they should
 * be, the file gets back what it had. Nothing can stop this half way.
 */
export const changeNotes = <E>(vfs: Files, id: string, plan: Plan<E>) =>
  Effect.gen(function* () {
    const over = yield* revisionOf(vfs, id);
    const file = yield* vfs.file(id);
    const how = yield* changeTiffNotes(file, plan);
    if (how === null) return;
    const undo = yield* undoing(file, how);
    const written = yield* vfs.patch(id, { ...how, over });
    const left = yield* Effect.flatMap(vfs.file(id), (after) =>
      changeTiffNotes(after, plan),
    ).pipe(Effect.orElseSucceed(() => undo));
    if (left === null) return;
    yield* vfs.patch(id, { ...undo, over: written.revision });
    return yield* new PutBack();
  }).pipe(Effect.uninterruptible);
