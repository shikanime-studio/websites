import type { Unavailable } from "@shikanime-studio/vfs";
import type { Effect, Stream } from "effect";

/** A file that a storage is taking, part by part. */
export interface Incoming {
  /** The id of the content that it becomes. */
  readonly id: string;
  readonly size: number;
  /** What `open` answered. */
  readonly session: string | null;
}

/**
 * A place for contents, which knows them by id and nothing else about them.
 * Names, folders, who may read and what is needed are for the rest of Boites.
 *
 * Each of these can be asked again when no answer came. The tests of
 * `storage.spec.ts` hold for all of them.
 */
export interface Storage {
  /** The largest file that it takes. */
  readonly largest: number;
  /** Gets ready for a file. Answers its own id for that, if it needs one. */
  readonly open: (
    file: Omit<Incoming, "session">,
  ) => Effect.Effect<string | null, Unavailable>;
  /** Takes a part, counted from 0. Answers what `finish` has to know of it. */
  readonly fill: (
    file: Incoming,
    part: number,
    bytes: Uint8Array,
  ) => Effect.Effect<string, Unavailable>;
  /** Makes the parts a content, given what each was answered, in order. */
  readonly finish: (
    file: Incoming,
    parts: readonly string[],
  ) => Effect.Effect<void, Unavailable>;
  /**
   * Forgets a session that will not be finished, with its parts. It never takes
   * a content away, as another session may have finished under the same id.
   */
  readonly giveUp: (file: Incoming) => Effect.Effect<void, Unavailable>;
  /** Some of the bytes, or null when there is no such content. */
  readonly read: (
    id: string,
    part: { readonly offset: number; readonly length: number },
  ) => Effect.Effect<
    Stream.Stream<Uint8Array, Unavailable> | null,
    Unavailable
  >;
  /** Erases contents, at most 1000. Those that are gone already are fine. */
  readonly erase: (ids: readonly string[]) => Effect.Effect<void, Unavailable>;
}
