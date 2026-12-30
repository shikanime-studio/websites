import type { ReadError } from "@shikanime-studio/vfs";
import type { SourceKept } from "../projects/place";
import { Denied, makeDirectory, NotFound, Vfs } from "@shikanime-studio/vfs";
import { DeviceRoot } from "@shikanime-studio/vfs/device";
import { Effect, Stream } from "effect";
import { permissionOf } from "../projects/folder-store";
import { isHandle } from "../projects/place";

/** A folder that a project has photos from. */
export interface Shareable {
  readonly id: string;
  readonly name: string;
  readonly kept: SourceKept | null;
}

/** One that Fade may read now, without a question. */
interface Folder {
  readonly id: string;
  readonly name: string;
  readonly handle: FileSystemDirectoryHandle;
}

/**
 * The folders of this computer that other devices may look into: those that the
 * person chose for a project, once each, and that the browser lets Fade read
 * now. It asks only in a click, and nobody clicks here.
 */
export const readableFolders = Effect.fnUntraced(function* (
  sources: readonly Shareable[],
) {
  const folders: Folder[] = [];
  for (const { id, name, kept } of sources) {
    if (!isHandle(kept)) continue;
    if (!(yield* permissionOf(kept, "queryPermission"))) continue;
    const same = yield* Effect.promise(() =>
      Promise.all(folders.map(({ handle }) => handle.isSameEntry(kept))),
    );
    if (!same.includes(true)) folders.push({ id, name, handle: kept });
  }
  return folders;
});

const split = (id: string) => {
  const at = id.indexOf("/");
  return at < 0
    ? { top: id, path: "" }
    : { top: id.slice(0, at), path: id.slice(at + 1) };
};

/**
 * Those folders as one place, with each at its top under the id of its source.
 * They are looked up each time that the top is listed, so that a folder that
 * was added is there, and one that was taken out is not.
 */
export function makeSharedFolders(
  sources: Effect.Effect<readonly Shareable[], ReadError>,
): typeof Vfs.Service {
  let known: Map<string, typeof Vfs.Service> | undefined;
  const look = Effect.gen(function* () {
    const folders = yield* readableFolders(yield* sources);
    known = new Map(
      folders.map(({ id, handle }) => [id, makeDirectory(handle)]),
    );
    return folders;
  });
  const placeOf = Effect.fnUntraced(function* (id: string) {
    const { top, path } = split(id);
    if (!known) yield* look;
    const place = known?.get(top);
    if (!place) return yield* new NotFound({ id });
    return { place, path, own: (path: string) => `${top}/${path}` };
  });

  const refuse = () => Effect.fail(new Denied());
  return Vfs.from({
    abilities: { isShared: false, isOffline: true, isGuarded: true },
    root: DeviceRoot,
    list: Effect.fnUntraced(function* (id: string) {
      if (id === DeviceRoot) {
        const folders = yield* look;
        return folders.map(({ id, name }) => ({ kind: "folder", id, name }));
      }
      const { place, path, own } = yield* placeOf(id);
      const entries = yield* place.list(path);
      return entries.map((entry) => ({ ...entry, id: own(entry.id) }));
    }),
    stat: Effect.fnUntraced(function* (id: string) {
      const { place, path, own } = yield* placeOf(id);
      return { ...(yield* place.stat(path)), id: own(path) };
    }),
    read: (id, part) =>
      Stream.unwrap(
        Effect.map(placeOf(id), ({ place, path }) => place.read(path, part)),
      ),
    create: refuse,
    replace: refuse,
    makeFolder: refuse,
    remove: refuse,
  });
}
