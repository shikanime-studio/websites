import type { FileEntry, FolderEntry } from "@shikanime-studio/vfs";
import { Boxes, DriveBox } from "@shikanime-studio/boites-sdk/boxes";
import { contentsOf, freeName, isName, Vfs } from "@shikanime-studio/vfs";
import { Effect, Stream } from "effect";

/**
 * Files of the device that are too much for Transfert, which go through the
 * Boites of who sends them. They are there while the link is made. From then on
 * Boites has them for the link alone, for as long as it lasts.
 */

/** Names that one folder can hold, in place of any that Boites refuses. */
export const namesOf = (files: readonly Pick<File, "name">[]) =>
  files.reduce<readonly string[]>((names, { name }, at) => {
    const wanted = isName(name) ? name : String(at + 1);
    return [...names, freeName(wanted, new Set(names))];
  }, []);

/** Also out of the bin, where they would take room for days. */
const discard = Effect.fnUntraced(
  function* ({ id }: FolderEntry) {
    const boites = yield* Vfs;
    const { erase } = yield* Boxes;
    yield* boites.remove(id);
    yield* erase({ box: DriveBox, id });
  },
  // What stays is in a folder of theirs, which they can delete.
  Effect.ignore({ log: true }),
);

interface Passing<A, E, R> {
  /** What the folder is called that they are in meanwhile. */
  readonly folder: string;
  readonly files: readonly File[];
  /** Told how many bytes of all of them have gone. */
  readonly onSent: (bytes: number) => void;
  /** Makes the link, with the files in the order in which they were given. */
  readonly use: (files: readonly FileEntry[]) => Effect.Effect<A, E, R>;
}

export const throughBoites = <A, E, R>({
  folder,
  files,
  onSent,
  use,
}: Passing<A, E, R>) =>
  Effect.scoped(
    Effect.gen(function* () {
      const boites = yield* Vfs;
      const { id } = yield* Effect.acquireRelease(
        boites.makeFolder(boites.root, folder),
        discard,
      );
      const names = namesOf(files);
      let sent = 0;
      const count = ({ length }: Uint8Array) =>
        Effect.sync(() => {
          sent += length;
          onSent(sent);
        });
      const entries = yield* Effect.forEach(files, (file, at) => {
        const { size, bytes } = contentsOf(file);
        return boites.create({
          ...{ folder: id, name: names[at] ?? file.name, size },
          bytes: Stream.tap(bytes, count),
        });
      });
      return yield* use(entries);
    }),
  );
