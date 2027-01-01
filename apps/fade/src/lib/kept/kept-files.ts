import type { FileEntry, ReadError, Vfs } from "@shikanime-studio/vfs";
import type { KeptModule } from "./kept-file";
import type { Gone } from "./kept-verdict";
import { Digest } from "@shikanime-studio/std";
import { contentsOf } from "@shikanime-studio/vfs";
import { Effect, Option } from "effect";
import { Hex } from "effect/encoding";
import { folderIn, Home, PluginsFolder } from "../drive/folders";
import { fileOf, isGone, readKept, saidBy } from "./kept-file";

/** The files of the modules that someone added, in their Boites. */

type Files = typeof Vfs.Service;

export interface There {
  readonly entry: FileEntry;
  /** Null for one that this Fade can't read, which it then leaves alone. */
  readonly module: KeptModule | Gone | null;
  readonly digest: string;
}

/** What was read of a file, so that it is not read again. */
export type ReadFiles = Map<string, There>;

export const digestOf = (module: KeptModule): Effect.Effect<string> =>
  Effect.map(Digest.sha256(saidBy(module)), Hex.encode);

const readFile = Effect.fnUntraced(function* (
  files: Files,
  entry: FileEntry,
): Effect.fn.Return<There, ReadError> {
  const file = yield* files.file(entry.id);
  const text = yield* Effect.promise(() => file.text());
  const found = Option.getOrNull(readKept(entry.name, text));
  if (!found) return { entry, module: null, digest: "" };
  if (isGone(found)) return { entry, module: found.kind, digest: "" };
  return { entry, module: found, digest: yield* digestOf(found) };
});

/** All that are in the folder, by the names of the files. */
export const filesIn = Effect.fnUntraced(function* (
  files: Files,
  folder: string | undefined,
  read: ReadFiles,
) {
  const entries = folder === undefined ? [] : yield* files.list(folder);
  const all = yield* Effect.forEach(
    entries.filter((entry) => entry.kind === "file"),
    Effect.fnUntraced(function* (entry) {
      const before = read.get(entry.id);
      const there: There =
        before?.entry.revision === entry.revision
          ? before
          : yield* readFile(files, entry);
      read.set(entry.id, there);
      return [entry.name, there] as const;
    }),
    { concurrency: 4 },
  );
  return new Map(all);
});

/** The folder with the modules, if there is one. Nothing is made to look. */
export const findFolder = Effect.fnUntraced(function* (files: Files) {
  const named = (parent: string, name: string) =>
    Effect.map(files.list(parent), (entries) =>
      entries.find((entry) => entry.kind === "folder" && entry.name === name),
    );
  const home = yield* named(files.root, Home);
  return home && (yield* named(home.id, PluginsFolder))?.id;
});

const makeFolder = Effect.fnUntraced(function* (files: Files) {
  const home = yield* folderIn(files, files.root, Home);
  return yield* folderIn(files, home, PluginsFolder);
});

/** Writes a file, only over the one that this device has seen. */
export const writeFile = Effect.fnUntraced(function* (
  files: Files,
  folder: string | undefined,
  {
    key,
    text,
    there,
  }: {
    readonly key: string;
    readonly text: string;
    readonly there: There | undefined;
  },
) {
  const contents = contentsOf(new Blob([text]));
  if (there) {
    const { id, revision } = there.entry;
    yield* files.replace(id, { ...contents, over: revision });
    return;
  }
  yield* files.create({
    ...{ folder: folder ?? (yield* makeFolder(files)), name: fileOf(key) },
    ...contents,
  });
});
