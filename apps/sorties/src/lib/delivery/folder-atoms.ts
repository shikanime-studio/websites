import type { FileEntry } from "@shikanime-studio/vfs";
import type { FnContext } from "effect/reactivity/Atom";
import { kindOf, mediaTypeOf } from "@shikanime-studio/preview/media-type";
import { NaturalOrder } from "@shikanime-studio/std";
import { contentsOf, freeName, Vfs } from "@shikanime-studio/vfs";
import {
  FinishedFolder,
  layerDrive,
  projectFolders,
  projectPath,
} from "@shikanime-studio/vfs/drive";
import { Effect, Order } from "effect";
import {
  family,
  keepAlive,
  make,
  refreshOnWindowFocus,
  runtime,
  withReactivity,
} from "effect/reactivity/Atom";
import { FADE_SITE, SITE, TRANSFERT_SITE } from "../config";

/**
 * The folder of a sortie, as Transfert shows it to who is signed in there. The
 * browser asks it directly, so the server of Sorties never has the files.
 */

/** Changes when a folder is made or dropped. */
export const SharedFolders = "sharedFolders";

/** The folders of all their projects, or `NotConnected` until they allow it. */
export const sharedFoldersAtom = make(
  projectFolders({ url: TRANSFERT_SITE }),
).pipe(withReactivity([SharedFolders]), refreshOnWindowFocus);

/** Where people let Transfert see their projects. It leads back to the page. */
export const allowUrl = (path: string) =>
  `${TRANSFERT_SITE}/projects?from=${encodeURIComponent(new URL(path, SITE).href)}`;

/** Where people connect a drive of their own, to have folders in it. */
export const driveUrl = `${TRANSFERT_SITE}/drive`;

export const folderUrl = (project: string) =>
  `${TRANSFERT_SITE}${projectPath(project)}`;

export const inFadeUrl = (project: string) =>
  `${FADE_SITE}/projects?shared=${encodeURIComponent(project)}`;

/** The file itself. Another address for other contents, or the old one stays. */
export const pictureUrl = (project: string, { id, revision }: FileEntry) =>
  `${folderUrl(project)}/api/drive/entries/${encodeURIComponent(id)}/file?preview&revision=${encodeURIComponent(revision)}`;

const byName = Order.mapInput(
  NaturalOrder.natural,
  ({ name }: { readonly name: string }) => name,
);
const sorted = (files: readonly FileEntry[]) => [...files].sort(byName);
const isPicture = ({ name }: FileEntry) =>
  kindOf(mediaTypeOf(name)) === "image";

export interface FolderFiles {
  readonly files: readonly FileEntry[];
  /** What Fade sent back. */
  readonly finished: readonly FileEntry[];
}

/** The file on its way, out of how many. */
export interface Adding {
  readonly done: number;
  readonly total: number;
}

/** What is in the folder of a project, and adding to it. */
export const folderAtoms = family((project: string) => {
  const drive = runtime(layerDrive({ url: TRANSFERT_SITE, project }));
  const Contents = [{ folderFiles: [project] }];

  const files = drive
    .atom(
      Effect.gen(function* () {
        const vfs = yield* Vfs;
        const entries = yield* vfs.list(vfs.root);
        const folder = entries.find(
          ({ kind, name }) => kind === "folder" && name === FinishedFolder,
        );
        const finished = folder ? yield* vfs.list(folder.id) : [];
        const only = (each: typeof entries) =>
          sorted(each.filter((entry) => entry.kind === "file"));
        return {
          files: only(entries),
          finished: only(finished).filter(isPicture),
        } satisfies FolderFiles;
      }),
    )
    .pipe(withReactivity(Contents), refreshOnWindowFocus);

  const adding = make<Adding | null>(null).pipe(keepAlive);

  /** Adds them one after the other. The first failure stops it. */
  const add = drive
    .fn(
      Effect.fnUntraced(
        function* (added: readonly File[], get: FnContext) {
          const vfs = yield* Vfs;
          const names = new Set(
            (yield* vfs.list(vfs.root)).map(({ name }) => name),
          );
          for (const [position, file] of added.entries()) {
            get.set(adding, { done: position + 1, total: added.length });
            const name = freeName(file.name, names);
            yield* vfs.create({ folder: vfs.root, name, ...contentsOf(file) });
            names.add(name);
          }
        },
        (effect, _, get) =>
          Effect.ensuring(
            effect,
            Effect.sync(() => {
              get.set(adding, null);
            }),
          ),
      ),
      { reactivityKeys: Contents },
    )
    // Going to another page does not stop an upload.
    .pipe(keepAlive);

  return { files, adding, add };
});
