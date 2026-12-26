import type { FileEntry } from "./entry";
import type { NewContents, NewFile } from "./vfs";
import { Effect, Semaphore } from "effect";
import { isName } from "./entry";
import { Vfs } from "./vfs";

type Place = typeof Vfs.Service;

/** Files on their way at once. More would each take longer. */
const Downloads = 4;

const filesIn = (place: Place) =>
  Effect.map(place.list(place.root), (entries) =>
    entries.filter((entry): entry is FileEntry => entry.kind === "file"),
  );

/** Another one for each content, so that a copy is never out of date. */
const copyName = ({ id, revision }: FileEntry): string => `${id} ${revision}`;

/**
 * A place that is far away, with copies of the files that were read whole in a
 * place that is near. Nothing is downloaded twice, however often it is read.
 *
 * `file` gives a file as it was when it was last listed. Everything else asks
 * the far place. What goes wrong with the copies is no reason to fail: the file
 * then comes from afar.
 */
export const makeCached = Effect.fnUntraced(function* (
  far: Place,
  near: Place,
) {
  const listed = new Map<string, FileEntry>();
  const copies = new Map(
    (yield* Effect.orElseSucceed(filesIn(near), () => [])).map((copy) => [
      copy.name,
      copy,
    ]),
  );
  const downloads = yield* Semaphore.make(Downloads);
  /** Whoever asks for a file that is on its way waits for that one. */
  const turns = new Map<string, Semaphore.Semaphore>();
  const inTurn = (name: string) => {
    const turn = turns.get(name) ?? Semaphore.makeUnsafe(1);
    turns.set(name, turn);
    return Semaphore.withPermit(turn);
  };

  const know = <A extends { readonly kind: string }>(entry: A): A => {
    const { kind, id } = entry as unknown as FileEntry;
    if (kind === "file") listed.set(id, entry as unknown as FileEntry);
    return entry;
  };

  /** Fails when it cannot be had this way, for whatever reason. */
  const nearFile = Effect.fnUntraced(function* (entry: FileEntry) {
    const name = copyName(entry);
    let copy = copies.get(name);
    // A page that closed while it was written left an empty one.
    if (copy && copy.size !== entry.size) {
      yield* near.remove(copy.id);
      copies.delete(name);
      copy = undefined;
    }
    copy ??= yield* Semaphore.withPermit(
      downloads,
      near.create({
        ...{ folder: near.root, name, size: entry.size },
        bytes: far.read(entry.id),
      }),
    );
    copies.set(name, copy);
    const file = yield* near
      .file(copy.id)
      // The browser emptied its storage.
      .pipe(Effect.tapError(() => Effect.sync(() => copies.delete(name))));
    return new File([file], entry.name, { lastModified: entry.modifiedAt });
  });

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
    file: Effect.fnUntraced(function* (id: string) {
      const entry = listed.get(id) ?? know(yield* far.stat(id));
      const afar = Semaphore.withPermit(downloads, far.file(id));
      if (entry.kind === "folder" || !isName(copyName(entry))) {
        return yield* afar;
      }
      return yield* nearFile(entry).pipe(
        Effect.catch(() => afar),
        inTurn(copyName(entry)),
      );
    }),
  });
});

/**
 * Removes the oldest files of a place, until the others take no more than
 * `room` bytes. Do this before the copies are used: one that is removed can no
 * longer be read, not even by who has the file.
 */
export const trim = Effect.fnUntraced(function* (place: Place, room: number) {
  const files = yield* filesIn(place);
  let used = 0;
  for (const { id, size } of files.sort(
    (a, b) => b.modifiedAt - a.modifiedAt,
  )) {
    used += size;
    if (used > room) yield* place.remove(id);
  }
});

/** One folder of a place, as a place of its own. */
export const within = (place: Place, folder: string): Place => ({
  ...place,
  root: folder,
});
