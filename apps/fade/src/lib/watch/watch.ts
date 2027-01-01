import type { FileEntry } from "@shikanime-studio/vfs";
import type { Failure } from "../failures";
import { Cause, Data, Effect, Queue, Schema, Stream } from "effect";

/** Photos that other programs save in a folder while Fade is open. */

/** How it is with the folders. */
/* eslint-disable ts/no-empty-object-type -- Data.taggedEnum requires {} members */
export type Watch = Data.TaggedEnum<{
  Off: {};
  /** How many photos came since it was switched on. */
  Watching: { readonly count: number };
  /** A folder can't be watched now. It is tried again. */
  Stopped: { readonly cause: Cause.Cause<Failure> };
}>;
/* eslint-enable ts/no-empty-object-type */
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Watch = Data.taggedEnum<Watch>();

/** The folder is gone, or the browser no longer tells what changes in it. */
export class WatchEnded extends Schema.TaggedError<WatchEnded>()("WatchEnded", {
  cause: Schema.optionalKey(Schema.Defect()),
}) {}

/** Chromium's own, which TypeScript does not know. */
interface FolderObserver {
  readonly observe: (folder: FileSystemDirectoryHandle) => Promise<void>;
  readonly disconnect: () => void;
}
type Observed = (records: ReadonlyArray<{ readonly type: string }>) => void;

declare global {
  interface Window {
    readonly FileSystemObserver?: new (observed: Observed) => FolderObserver;
  }
}

export const canWatch = (): boolean =>
  typeof window !== "undefined" && window.FileSystemObserver !== undefined;

const observe = (
  folder: FileSystemDirectoryHandle,
  changed: Queue.Queue<void, WatchEnded | Cause.Done>,
) =>
  Effect.gen(function* () {
    const Observer = window.FileSystemObserver;
    if (!Observer) return yield* new WatchEnded({});
    const observer = new Observer((records) => {
      const isOver = records.some(({ type }) => type === "errored");
      if (isOver)
        Queue.failCauseUnsafe(changed, Cause.fail(new WatchEnded({})));
      else Queue.offerUnsafe(changed, undefined);
    });
    yield* Effect.addFinalizer(() => Effect.sync(() => observer.disconnect()));
    yield* Effect.tryPromise({
      try: () => observer.observe(folder),
      catch: (cause) => new WatchEnded({ cause }),
    });
    // What came before it was watched is looked at as well.
    yield* Queue.offer(changed, undefined);
  });

/**
 * Tells once that it has begun, and then whenever something in the folder
 * changes. Changes that nobody asked for yet are told as one.
 */
export const changesIn = (folder: FileSystemDirectoryHandle) =>
  Stream.callback<void, WatchEnded>((changed) => observe(folder, changed), {
    ...{ bufferSize: 1, strategy: "sliding" },
  });

type Seen = Pick<FileEntry, "id" | "size" | "modifiedAt">;

/**
 * Which files are whole: a program may still write in one that changed since it
 * was last seen. An empty one is not begun, and tells when it is.
 */
export function wholeOf<T extends Seen>(
  files: readonly T[],
  before: ReadonlyMap<string, Seen>,
): { readonly whole: readonly T[]; readonly growing: readonly T[] } {
  const isWhole = ({ id, size, modifiedAt }: T) => {
    const last = before.get(id);
    return last?.size === size && last.modifiedAt === modifiedAt;
  };
  const begun = files.filter(({ size }) => size > 0);
  return {
    whole: begun.filter(isWhole),
    growing: begun.filter((file) => !isWhole(file)),
  };
}
