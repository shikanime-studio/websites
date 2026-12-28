import type { ReadError } from "@shikanime-studio/vfs";
import { copies, deviceFirst } from "@shikanime-studio/app/kept";
import { contentsOf, EntrySchema, freeName, Vfs } from "@shikanime-studio/vfs";
import {
  driveUsage,
  layerDrive,
  UsageSchema,
} from "@shikanime-studio/vfs/drive";
import { Effect, Schema } from "effect";
import * as Atom from "effect/reactivity/Atom";
import { askLink } from "./drive-link";

/**
 * What the drive page shows. It only knows the `Vfs`, so another place could
 * take the drive's.
 */

/** What changes with every write. */
const Contents = ["drive"];

/** Any other failure is an answer: a refusal, or a folder that is gone. */
const isUnavailable = ({ _tag }: ReadError) => _tag === "Unavailable";

const drive = Atom.runtime(layerDrive());

/** Fails with `Denied` for who has no drive. */
export const usageAtom = Atom.make(
  deviceFirst({
    copy: copies.of(["usage"], UsageSchema),
    ask: driveUsage(),
    away: isUnavailable,
  }),
).pipe(Atom.withReactivity(Contents));

const FolderSchema = Schema.Struct({
  entries: Schema.Array(EntrySchema),
  /** From the top to this one. */
  path: Schema.Array(EntrySchema),
});
export type Folder = typeof FolderSchema.Type;

const byName = new Intl.Collator(undefined, { numeric: true });

const readFolder = Effect.fnUntraced(function* (path: string) {
  const vfs = yield* Vfs;
  const ids = path.split("/").filter((id) => id !== "");
  const [entries, folders] = yield* Effect.all(
    [
      vfs.list(ids.at(-1) ?? vfs.root),
      Effect.forEach(ids, vfs.stat, { concurrency: "unbounded" }),
    ],
    { concurrency: "unbounded" },
  );
  return {
    entries: [...entries].sort((a, b) => byName.compare(a.name, b.name)),
    path: folders,
  } satisfies Folder;
});

/** By the ids on the way to the folder, with `/` between. */
export const folderAtom = Atom.family((path: string) =>
  drive
    .atom(
      deviceFirst({
        copy: copies.of(["folder", path], FolderSchema),
        ask: readFolder(path),
        away: isUnavailable,
      }),
    )
    .pipe(Atom.withReactivity(Contents)),
);

export interface Adding {
  readonly name: string;
  readonly done: number;
  readonly total: number;
}

/** The file on its way, while there is one. */
export const addingAtom = Atom.make<Adding | null>(null).pipe(Atom.keepAlive);

/** Puts files in a folder, one after the other. The first failure stops it. */
export const addFilesAtom = drive
  .fn(
    Effect.fnUntraced(
      function* (
        {
          folder,
          files,
        }: { folder: string | undefined; files: readonly File[] },
        get: Atom.FnContext,
      ) {
        const vfs = yield* Vfs;
        const id = folder ?? vfs.root;
        const names = new Set((yield* vfs.list(id)).map(({ name }) => name));
        for (const [done, file] of files.entries()) {
          get.set(addingAtom, { name: file.name, done, total: files.length });
          const name = freeName(file.name, names);
          yield* vfs.create({ folder: id, name, ...contentsOf(file) });
          names.add(name);
        }
      },
      (effect, _, get) =>
        Effect.ensuring(
          effect,
          Effect.sync(() => get.set(addingAtom, null)),
        ),
    ),
    { reactivityKeys: Contents },
  )
  // Leaving the folder does not stop an upload.
  .pipe(Atom.keepAlive);

export const makeFolderAtom = drive.fn(
  Effect.fnUntraced(function* (made: {
    folder: string | undefined;
    name: string;
  }) {
    const vfs = yield* Vfs;
    return yield* vfs.makeFolder(made.folder ?? vfs.root, made.name);
  }),
  { reactivityKeys: Contents },
);

/** Copies files behind a new link, and gives its address. */
export const linkAtom = Atom.fn((files: readonly string[]) => askLink(files));

export const removeAtom = drive.fn(
  (id: string) => Effect.flatMap(Vfs, (vfs) => vfs.remove(id)),
  { reactivityKeys: Contents },
);
