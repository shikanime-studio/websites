import type { FileEntry } from "@shikanime-studio/vfs";
import type { ShownFile } from "./folder";
import { BoxSchema, DriveBox } from "@shikanime-studio/boites-sdk/boxes";
import * as Copies from "@shikanime-studio/sdk/copies";
import { contentsOf, freeName } from "@shikanime-studio/vfs";
import { Effect, Layer, Schema } from "effect";
import * as Atom from "effect/reactivity/Atom";
import { askBoites } from "../../rpc/client";
import { FilesKey, filesOutbox, forgetProblem, WaitsKey } from "./files-outbox";
import { FolderContentsSchema, readFolder } from "./folder";
import { forgetFiles, nearFiles } from "./near-files";
import { ownerOf } from "./owner";

/** What the page of the folders shows, from this device and from Boites. */

/** What changes with every write. */
export const Written = [FilesKey, WaitsKey];
/** What changes with the copies that are kept here. */
const CopiesKey = "files-copies";

/** Any other failure is an answer: a refusal, or a folder that is gone. */
export const isUnavailable = ({ _tag }: { readonly _tag: string }) =>
  _tag === "Unavailable" || _tag === "RpcClientError";

export const runtime = Atom.runtime(Layer.empty);

/** The files of who is signed in, and who that is. */
const mine = Effect.fnUntraced(function* (get: Parameters<typeof ownerOf>[0]) {
  const owner = yield* ownerOf(get);
  return { owner, ...(yield* nearFiles(owner)) };
});

type Mine = Effect.Success<ReturnType<typeof mine>>;

/** The same for who is not an atom. */
export const mineAtom = runtime.atom((get) => mine(get));

/** How much room is taken. Fails with `Denied` for who has none. */
export const roomAtom = runtime
  .atom((get) =>
    Copies.deviceFirst({
      copy: Copies.device.of(["room"], BoxSchema),
      ask: Effect.andThen(
        ownerOf(get),
        askBoites((server) => server.box({ box: DriveBox })),
      ),
      away: isUnavailable,
    }),
  )
  .pipe(Atom.withReactivity([FilesKey]));

/** By the ids on the way to the folder, with `/` between. */
export const folderAtom = Atom.family((path: string) =>
  runtime
    .atom((get) => {
      const owner = ownerOf(get);
      return Copies.deviceFirst({
        copy: Copies.device.of(["folder", path], FolderContentsSchema),
        ask: Effect.flatMap(owner, (id) =>
          Effect.flatMap(nearFiles(id), (near) => readFolder(near, path)).pipe(
            Effect.tapErrorTag("Denied", () => forgetFiles(id)),
          ),
        ),
        away: isUnavailable,
      });
    })
    .pipe(Atom.withReactivity(Written)),
);

/** The files of a folder that this device has, by their ids. */
export const heldAtom = Atom.family((path: string) =>
  runtime
    .atom((get) =>
      Effect.gen(function* () {
        const { entries } = yield* get.result(folderAtom(path));
        const near = yield* mine(get);
        const found = yield* Effect.forEach(
          entries.filter((entry) => entry.kind === "file"),
          (entry) =>
            Effect.map(near.held(entry), (file) =>
              file ? [[entry.id, file] as const] : [],
            ),
        );
        return new Map(found.flat());
      }),
    )
    .pipe(Atom.withReactivity([CopiesKey])),
);

export interface Adding {
  readonly name: string;
  readonly done: number;
  readonly total: number;
}

/** The file on its way, while there is one. */
export const addingAtom = Atom.make<Adding | null>(null).pipe(Atom.keepAlive);

/**
 * Puts files in a folder. They are on this device first, and are sent from
 * there. The first failure stops it.
 */
export const addFilesAtom = runtime
  .fn(
    Effect.fnUntraced(
      function* (
        {
          folder,
          files,
        }: { folder: string | undefined; files: readonly File[] },
        get: Atom.FnContext,
      ) {
        const { owner, vfs } = yield* mine(get);
        const id = folder ?? vfs.root;
        const names = new Set((yield* vfs.list(id)).map(({ name }) => name));
        for (const [done, file] of files.entries()) {
          get.set(addingAtom, { name: file.name, done, total: files.length });
          const name = freeName(file.name, names);
          yield* vfs.create({ folder: id, name, ...contentsOf(file) });
          names.add(name);
        }
        yield* forgetProblem(owner);
        get.set(filesOutbox.sendAtom, owner);
      },
      (effect, _, get) =>
        Effect.ensuring(
          effect,
          Effect.sync(() => get.set(addingAtom, null)),
        ),
    ),
    { reactivityKeys: Written },
  )
  // Leaving the folder does not stop it.
  .pipe(Atom.keepAlive);

interface NewFolder {
  readonly folder: string | undefined;
  readonly name: string;
}

export const makeFolderIn = ({ vfs }: Mine, { folder, name }: NewFolder) =>
  vfs.makeFolder(folder ?? vfs.root, name);

export const makeFolderAtom = runtime.fn(
  (asked: NewFolder, get) =>
    Effect.flatMap(mine(get), (files) => makeFolderIn(files, asked)),
  { reactivityKeys: Written },
);

interface Move extends NewFolder {
  readonly id: string;
}

export const moveIn = Effect.fnUntraced(function* (
  { vfs, real: realIds }: Mine,
  asked: Move,
) {
  const real = yield* realIds;
  const id = real(asked.id);
  const folder = real(asked.folder ?? vfs.root);
  const { name } = asked;
  return yield* askBoites((server) =>
    server.move({ box: DriveBox, id, folder, name }),
  );
});

/** Gives something another name, another folder, or both. */
export const moveAtom = runtime.fn(
  (asked: Move, get) =>
    Effect.flatMap(mine(get), (files) => moveIn(files, asked)),
  { reactivityKeys: Written },
);

/** Into the bin. What only waited here is gone at once. */
export const removeAtom = runtime.fn(
  (id: string, get) => Effect.flatMap(mine(get), ({ vfs }) => vfs.remove(id)),
  { reactivityKeys: Written },
);

/** There is no room for a copy, or this browser keeps none. */
export class NoRoomHere extends Schema.TaggedError<NoRoomHere>()(
  "NoRoomHere",
  {},
) {}

/** Keeps a copy of a file here, to open it without a connection. */
export const keepAtom = runtime
  .fn(
    Effect.fnUntraced(function* (file: ShownFile, get: Atom.FnContext) {
      const near = yield* mine(get);
      yield* near.vfs.file(file.id);
      if (!(yield* near.held(file))) return yield* new NoRoomHere();
    }),
    { reactivityKeys: [CopiesKey], concurrent: true },
  )
  .pipe(Atom.keepAlive);

export const letGoAtom = runtime.fn(
  (file: FileEntry, get) =>
    Effect.flatMap(mine(get), (near) => near.letGo(file)),
  { reactivityKeys: [CopiesKey] },
);
