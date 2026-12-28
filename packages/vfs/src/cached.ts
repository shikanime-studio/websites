import type { FileEntry } from "./entry";
import type { Tiers } from "./tiers";
import type { NewContents, NewFile, Part } from "./vfs";
import { Effect, Stream } from "effect";
import { isName } from "./entry";
import { contentsOf, Vfs } from "./vfs";

type Place = typeof Vfs.Service;

/** Another one for each content, so that a copy is never out of date. */
const copyName = ({ id, revision }: FileEntry): string => `${id} ${revision}`;

/**
 * A place that is far away, with copies of the files that were read whole in
 * tiers that are near. Nothing is downloaded twice, however often it is read.
 *
 * A file that has a copy is given as it was when it was last listed. Everything
 * else asks the far place. What goes wrong with the copies is no reason to fail:
 * the file then comes from afar.
 */
export const makeCached = (far: Place, tiers: Tiers): Place => {
  const listed = new Map<string, FileEntry>();
  const know = <A extends { readonly kind: string }>(entry: A): A => {
    const { kind, id } = entry as unknown as FileEntry;
    if (kind === "file") listed.set(id, entry as unknown as FileEntry);
    return entry;
  };

  return Vfs.from({
    ...far,
    list: (folder) =>
      Effect.map(far.list(folder), (entries) => entries.map(know)),
    stat: (id) => Effect.map(far.stat(id), know),
    create: <E>(file: NewFile<E>) => Effect.map(far.create(file), know),
    replace: <E>(id: string, contents: NewContents<E>) =>
      Effect.map(far.replace(id, contents), know),
    remove: (id) =>
      Effect.tap(far.remove(id), () => Effect.sync(() => listed.delete(id))),
    read: (id: string, part?: Part) =>
      Stream.unwrap(
        Effect.gen(function* () {
          const entry = listed.get(id);
          const copy =
            entry && (yield* tiers.find(copyName(entry), entry.size));
          if (!copy) return far.read(id, part);
          const { offset, length } = part ?? { offset: 0, length: copy.size };
          return contentsOf(copy.slice(offset, offset + length)).bytes;
        }),
      ),
    file: Effect.fnUntraced(function* (id: string) {
      const entry = listed.get(id) ?? know(yield* far.stat(id));
      if (entry.kind === "folder" || !isName(copyName(entry))) {
        return yield* far.file(id);
      }
      const { name, size, modifiedAt: lastModified } = entry;
      const contents = { size, bytes: far.read(id) };
      return yield* tiers
        .get(copyName(entry), Effect.succeed(contents), size)
        .pipe(
          Effect.map((copy) => new File([copy], name, { lastModified })),
          Effect.catch(() => far.file(id)),
        );
    }),
  });
};

/** One folder of a place, as a place of its own. */
export const within = (place: Place, folder: string): Place => ({
  ...place,
  root: folder,
});
