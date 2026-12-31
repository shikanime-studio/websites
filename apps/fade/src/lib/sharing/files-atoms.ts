import type { Entry, FileEntry } from "@shikanime-studio/vfs";
import { Download } from "@shikanime-studio/std/browser";
import { Effect, Stream } from "effect";
import { family, fn, keepAlive, make } from "effect/reactivity/Atom";
import { boitesAccess } from "../boites/access";
import { accessAtom } from "../drive/drive-atoms";
import { createFree } from "../drive/drive-export";
import { sharedDrive } from "../drive/drives";

/** The files of a shared project, as its page shows them. */

export interface SharedFolder {
  readonly project: string;
  /** None is all that is not in a folder. */
  readonly folder: string | undefined;
}

export interface SharedListing {
  /** What the open folder is called. None for the top. */
  readonly name: string | null;
  /** The folders first. */
  readonly entries: readonly Entry[];
}

export const sharedListingAtom = family(({ project, folder }: SharedFolder) =>
  make((get) =>
    Effect.gen(function* () {
      get(accessAtom);
      // Or it can't be told from files that Boites refuses to show.
      yield* boitesAccess;
      const files = yield* sharedDrive(project).files;
      const [opened, entries] = yield* Effect.all(
        [
          folder === undefined ? Effect.succeed(null) : files.stat(folder),
          files.list(folder ?? files.root),
        ],
        { concurrency: "unbounded" },
      );
      const byName = [...entries].sort(
        (one, other) =>
          Number(one.kind === "file") - Number(other.kind === "file") ||
          one.name.localeCompare(other.name),
      );
      return { name: opened?.name ?? null, entries: byName };
    }),
  ),
);

export interface Adding {
  readonly done: number;
  readonly total: number;
}

/** How far it is with the files that are being added. */
export const addingAtom = keepAlive(make<Adding | null>(null));

/** Those that are there stay when a later one does not fit. */
export const addFilesAtom = fn(
  (
    { files, ...where }: SharedFolder & { readonly files: readonly File[] },
    get,
  ) => {
    const { registry } = get;
    const total = files.length;
    return Effect.gen(function* () {
      const drive = yield* sharedDrive(where.project).files;
      for (const [done, file] of files.entries()) {
        registry.set(addingAtom, { done, total });
        yield* createFree(drive, where.folder ?? drive.root, file.name, file);
      }
    }).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          registry.set(addingAtom, null);
          registry.refresh(sharedListingAtom(where));
        }),
      ),
    );
  },
);

export const removeSharedAtom = fn(
  ({ id, ...where }: SharedFolder & { readonly id: string }, { registry }) =>
    Effect.gen(function* () {
      const drive = yield* sharedDrive(where.project).files;
      yield* drive.remove(id);
    }).pipe(
      Effect.ensuring(
        Effect.sync(() => registry.refresh(sharedListingAtom(where))),
      ),
    ),
);

export const downloadSharedAtom = fn(
  ({ project, file }: { readonly project: string; readonly file: FileEntry }) =>
    Effect.gen(function* () {
      const drive = yield* sharedDrive(project).files;
      const parts = yield* Stream.runCollect(drive.read(file.id));
      yield* Download.save(new Blob([...parts]), file.name);
    }),
);
