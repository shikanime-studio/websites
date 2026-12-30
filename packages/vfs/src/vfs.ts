import type { Entry, FileEntry, FolderEntry } from "./entry";
import type { ReadError, WriteError } from "./errors";
import { Context, Effect, Stream } from "effect";
import { isName } from "./entry";
import { BadName, NotFound, WrongSize } from "./errors";

/** What differs between places, for those who can do better with it. */
export interface Abilities {
  /** What is written here is seen from other devices. */
  readonly isShared: boolean;
  /** Works without a network. */
  readonly isOffline: boolean;
  /** A write to a file that has changed is refused, however close they are. */
  readonly isGuarded: boolean;
}

/** A part of a file, as the first byte and how many follow. */
export interface Part {
  readonly offset: number;
  readonly length: number;
}

export interface Contents<E = never> {
  /** Drives want to know it before the first byte. */
  readonly size: number;
  readonly bytes: Stream.Stream<Uint8Array<ArrayBuffer>, E>;
}

export interface NewFile<E = never> extends Contents<E> {
  readonly folder: string;
  readonly name: string;
}

export interface NewContents<E = never> extends Contents<E> {
  /** Refuse, with `Changed`, unless this is still the revision. */
  readonly over?: string;
}

/** What to take out of a file, and what to put in its place. */
export interface Change extends Part {
  readonly bytes: Uint8Array<ArrayBuffer>;
  /** Refuse, with `Changed`, unless this is still the revision. */
  readonly over: string;
}

/** What a place that keeps files has to do. */
export interface Backend {
  readonly abilities: Abilities;
  /** The id of the folder that holds everything else. */
  readonly root: string;
  readonly list: (folder: string) => Effect.Effect<readonly Entry[], ReadError>;
  readonly stat: (id: string) => Effect.Effect<Entry, ReadError>;
  /** The bytes of a file. A part that goes past its end stops there. */
  readonly read: (
    id: string,
    part?: Part,
  ) => Stream.Stream<Uint8Array<ArrayBuffer>, ReadError>;
  /** All or nothing: contents that fail leave no file. */
  readonly create: <E>(
    file: NewFile<E>,
  ) => Effect.Effect<FileEntry, E | WriteError>;
  /** All or nothing: contents that fail leave the file as it was. */
  readonly replace: <E>(
    id: string,
    contents: NewContents<E>,
  ) => Effect.Effect<FileEntry, E | WriteError>;
  /**
   * All or nothing as well. For places that can change a part of a file without
   * being given all of it. Others get the file anew, through `replace`.
   */
  readonly patch?: (
    id: string,
    change: Change,
  ) => Effect.Effect<FileEntry, WriteError>;
  readonly makeFolder: (
    folder: string,
    name: string,
  ) => Effect.Effect<FolderEntry, WriteError>;
  /** A folder goes with all it holds. */
  readonly remove: (id: string) => Effect.Effect<void, ReadError>;
  /** For places that can hand out a file without reading it. */
  readonly file?: (id: string) => Effect.Effect<File, ReadError>;
}

/** Fails at the byte too many, or at the end when some are missing. */
export function measured<E>({
  size,
  bytes,
}: Contents<E>): Contents<E | WrongSize>["bytes"] {
  return Stream.suspend(() => {
    let actual = 0;
    const wrong = () => new WrongSize({ expected: size, actual });
    return bytes.pipe(
      Stream.mapEffect((chunk) => {
        actual += chunk.length;
        return actual > size ? Effect.fail(wrong()) : Effect.succeed(chunk);
      }),
      Stream.concat(
        Stream.suspend(() =>
          actual === size ? Stream.empty : Stream.fail(wrong()),
        ),
      ),
    );
  });
}

const checked = (name: string) =>
  isName(name) ? Effect.void : Effect.fail(new BadName({ name }));

/** What a file is after a change, read from where it is now. */
const contentsAfter = (
  { read }: Pick<Backend, "read">,
  { id, size }: FileEntry,
  { offset, length, bytes, over }: Change,
): NewContents<ReadError> => {
  const end = offset + length;
  return {
    ...{ over, size: size - length + bytes.length },
    bytes: read(id, { offset: 0, length: offset }).pipe(
      Stream.concat(Stream.succeed(bytes)),
      Stream.concat(read(id, { offset: end, length: size - end })),
    ),
  };
};

/** What every place has in common, so that a backend can leave it out. */
const complete = (backend: Backend) => ({
  ...backend,
  create: <E>(file: NewFile<E>): Effect.Effect<FileEntry, E | WriteError> =>
    Effect.andThen(
      checked(file.name),
      Effect.suspend(() => backend.create({ ...file, bytes: measured(file) })),
    ),
  replace: <E>(
    id: string,
    contents: NewContents<E>,
  ): Effect.Effect<FileEntry, E | WriteError> =>
    backend.replace(id, { ...contents, bytes: measured(contents) }),
  patch: Effect.fnUntraced(function* (id: string, change: Change) {
    const entry = yield* backend.stat(id);
    if (entry.kind === "folder") return yield* new NotFound({ id });
    const end = change.offset + change.length;
    if (change.offset < 0 || change.length < 0 || end > entry.size) {
      return yield* new WrongSize({ expected: end, actual: entry.size });
    }
    if (backend.patch) return yield* backend.patch(id, change);
    const contents = contentsAfter(backend, entry, change);
    return yield* backend.replace(id, {
      ...contents,
      bytes: measured(contents),
    });
  }),
  makeFolder: (folder: string, name: string) =>
    Effect.andThen(checked(name), backend.makeFolder(folder, name)),
  /** A file for what takes one, such as a decoder or a form. */
  file:
    backend.file ??
    Effect.fnUntraced(function* (id: string) {
      const entry = yield* backend.stat(id);
      if (entry.kind === "folder") return yield* new NotFound({ id });
      const chunks = yield* Stream.runCollect(backend.read(id));
      const { name, modifiedAt: lastModified } = entry;
      return new File(chunks, name, { lastModified });
    }),
});

/**
 * Files, wherever they are: a folder on this computer, the browser's own
 * storage, or a drive. Who uses it does not know which.
 */
export class Vfs extends Context.Service<Vfs, ReturnType<typeof complete>>()(
  "@shikanime-studio/vfs/Vfs",
) {
  static readonly from = (backend: Backend): typeof Vfs.Service =>
    complete(backend);
}

/** The contents of a file that is already here. */
export const contentsOf = (blob: Blob): Contents => ({
  size: blob.size,
  bytes: Stream.fromReadableStream({
    evaluate: () => blob.stream(),
    onError: (error) => error,
  }).pipe(Stream.orDie),
});
