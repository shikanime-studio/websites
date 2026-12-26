import type { Entry } from "@shikanime-studio/vfs";
import { contentsOf, Vfs } from "@shikanime-studio/vfs";
import { driveUsage, layerDrive } from "@shikanime-studio/vfs/drive";
import { Effect } from "effect";
import * as Atom from "effect/reactivity/Atom";
import { askLink } from "./drive-link";
import { freeName } from "./free-name";

/**
 * What the drive page shows. It only knows the `Vfs`, so another place could
 * take the drive's.
 */

/** What changes with every write. */
const Contents = ["drive"];

const drive = Atom.runtime(layerDrive());

/** Fails with `Denied` for who has no drive. */
export const usageAtom = Atom.make(driveUsage()).pipe(
  Atom.withReactivity(Contents),
);

export interface Folder {
  readonly entries: readonly Entry[];
  /** From the top to this one. */
  readonly path: readonly Entry[];
}

const byName = new Intl.Collator(undefined, { numeric: true });

/** By the ids on the way to the folder, with `/` between. */
export const folderAtom = Atom.family((path: string) =>
  drive
    .atom(
      Effect.gen(function* () {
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
        { folder, files }: { folder: string | undefined; files: readonly File[] },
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
  Effect.fnUntraced(function* (made: { folder: string | undefined; name: string }) {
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
