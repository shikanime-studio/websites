import type { Full, Unavailable } from "@shikanime-studio/vfs";
import type { Effect } from "effect";

/** No storage takes more of one file, which is about 80 GB. */
export const MostParts = 10_000;

/** A content that a storage has. */
export interface Held {
  readonly id: string;
  /** What `finish` answered. */
  readonly storageName: string | null;
}

/** What is used of a storage, and what it holds, or null without an end. */
export interface Room {
  readonly used: number;
  readonly quota: number | null;
}

/** A file that a storage is taking, part by part. */
export interface Incoming {
  /** The id of the content that it becomes. */
  readonly id: string;
  readonly size: number;
  /** What its owner called it, for a storage that shows it to them. */
  readonly name: string;
  /** What `open` answered. */
  readonly session: string | null;
}

/**
 * A place for contents. Folders, who may read and what is needed are for the
 * rest of Boites.
 *
 * Each of these can be asked again when no answer came. The tests of
 * `storage.spec.ts` hold for all of them.
 */
export interface Storage {
  /** The largest file that it takes. */
  readonly largest: number;
  /** How many parts of one file it takes at once. With 1, they come in order. */
  readonly together: number;
  /** What it says about its room, or null when Boites counts that itself. */
  readonly room: Effect.Effect<Room, Unavailable> | null;
  /** Gets ready for a file. Answers its own id for that, if it needs one. */
  readonly open: (
    file: Omit<Incoming, "session">,
  ) => Effect.Effect<string | null, Full | Unavailable>;
  /** Takes a part, counted from 0. Answers what `finish` has to know of it. */
  readonly fill: (
    file: Incoming,
    part: number,
    bytes: Uint8Array,
  ) => Effect.Effect<string, Full | Unavailable>;
  /**
   * Makes the parts a content, given what each was answered, in order. Answers
   * what it is called here, if that is not its id.
   */
  readonly finish: (
    file: Incoming,
    parts: readonly string[],
  ) => Effect.Effect<string | null, Unavailable>;
  /**
   * Forgets a session that will not be finished, with its parts. It never takes
   * away what another session made, also when that was under the same id.
   */
  readonly giveUp: (file: Incoming) => Effect.Effect<void, Unavailable>;
  /**
   * Some of the bytes, or null when there is no such content. They are as the
   * platform has them, so a browser gets a large file without work for us.
   */
  readonly read: (
    content: Held,
    part: { readonly offset: number; readonly length: number },
  ) => Effect.Effect<ReadableStream<Uint8Array> | null, Unavailable>;
  /** Erases contents, at most 1000. Those that are gone already are fine. */
  readonly erase: (
    contents: readonly Held[],
  ) => Effect.Effect<void, Unavailable>;
}
