import type { Entry, FileEntry, FolderEntry } from "./entry";
import type { NewContents, NewFile, Part } from "./vfs";
import { Effect, Layer, Stream } from "effect";
import { Changed, NameTaken, NotFound } from "./errors";
import { Vfs } from "./vfs";

interface FolderNode {
  readonly folder: string | null;
  readonly entry: FolderEntry;
}
interface FileNode {
  readonly folder: string | null;
  readonly entry: FileEntry;
  readonly blob: Blob;
}
type Node = FolderNode | FileNode;

const Root = "0";

const inFolder = (nodes: ReadonlyMap<string, Node>, folder: string): Entry[] =>
  [...nodes.values()]
    .filter((node) => node.folder === folder)
    .map(({ entry }) => entry);

/** The files and folders, and the checks before they change. */
function nodesInMemory() {
  const nodes = new Map<string, Node>([
    [Root, { folder: null, entry: { kind: "folder", id: Root, name: "" } }],
  ]);
  let count = 0;

  const find = (id: string) =>
    Effect.suspend(() => {
      const node = nodes.get(id);
      return node ? Effect.succeed(node) : Effect.fail(new NotFound({ id }));
    });
  const within = (folder: string) => inFolder(nodes, folder);
  const checkFolder = Effect.fnUntraced(function* (id: string) {
    const { entry } = yield* find(id);
    if (entry.kind !== "folder") return yield* new NotFound({ id });
  });
  const drop = (id: string) => {
    for (const child of within(id)) drop(child.id);
    nodes.delete(id);
  };
  return {
    ...{ find, within, checkFolder, drop },
    findFile: (id: string) =>
      Effect.flatMap(find(id), (node) =>
        "blob" in node
          ? Effect.succeed(node)
          : Effect.fail(new NotFound({ id })),
      ),
    checkFree: Effect.fnUntraced(function* (folder: string, name: string) {
      yield* checkFolder(folder);
      if (within(folder).some((entry) => entry.name === name)) {
        return yield* new NameTaken({ name });
      }
    }),
    newId: () => String(++count),
    put: (folder: string | null, id: string, name: string, blob: Blob) => {
      const entry: FileEntry = {
        ...{ kind: "file", id, name, size: blob.size },
        ...{ modifiedAt: Date.now(), revision: String(++count) },
      };
      nodes.set(id, { folder, entry, blob });
      return entry;
    },
    putFolder: (folder: string, entry: FolderEntry) => {
      nodes.set(entry.id, { folder, entry });
      return entry;
    },
  };
}

type Nodes = ReturnType<typeof nodesInMemory>;

const readsOf = ({ find, findFile, within, checkFolder }: Nodes) => ({
  list: (folder: string) =>
    Effect.map(checkFolder(folder), () => within(folder)),
  stat: (id: string) => Effect.map(find(id), ({ entry }) => entry),
  // By reference, so that a file is not in memory twice.
  file: (id: string) =>
    Effect.map(
      findFile(id),
      ({ entry, blob }) =>
        new File([blob], entry.name, { lastModified: entry.modifiedAt }),
    ),
  read: (id: string, part?: Part) =>
    Stream.unwrap(
      Effect.map(findFile(id), ({ blob }) => {
        const { offset, length } = part ?? { offset: 0, length: blob.size };
        return Stream.fromEffect(
          Effect.promise(() => blob.slice(offset, offset + length).bytes()),
        );
      }),
    ),
});

const writesOf = ({
  find,
  findFile,
  checkFree,
  newId,
  put,
  putFolder,
  drop,
}: Nodes) => ({
  create: Effect.fnUntraced(function* <E>(file: NewFile<E>) {
    const { folder, name, bytes } = file;
    yield* checkFree(folder, name);
    const blob = new Blob(yield* Stream.runCollect(bytes));
    // Reading the contents takes time, in which others may write.
    yield* checkFree(folder, name);
    return put(folder, newId(), name, blob);
  }),
  replace: Effect.fnUntraced(function* <E>(
    id: string,
    { bytes, over }: NewContents<E>,
  ) {
    yield* findFile(id);
    const blob = new Blob(yield* Stream.runCollect(bytes));
    const { folder, entry } = yield* findFile(id);
    if (over !== undefined && over !== entry.revision) {
      return yield* new Changed({ id });
    }
    return put(folder, id, entry.name, blob);
  }),
  makeFolder: Effect.fnUntraced(function* (folder: string, name: string) {
    yield* checkFree(folder, name);
    return putFolder(folder, { kind: "folder", id: newId(), name });
  }),
  remove: Effect.fnUntraced(function* (id: string) {
    // There is always a root.
    if (id === Root) return yield* new NotFound({ id });
    yield* find(id);
    drop(id);
  }),
});

/** Files that go with the page. For tests, and the plainest backend to read. */
export const makeMemory = Effect.sync(() => {
  const nodes = nodesInMemory();
  return Vfs.from({
    abilities: { isShared: false, isOffline: true, isGuarded: true },
    root: Root,
    ...readsOf(nodes),
    ...writesOf(nodes),
  });
});

export const layerMemory: Layer.Layer<Vfs> = Layer.effect(Vfs, makeMemory);
