import type { Entry } from "./entry";
import type { NewContents, NewFile } from "./vfs";
import { Effect, Schema } from "effect";
import { EntrySchema, isName } from "./entry";
import { Unavailable } from "./errors";
import { pageTurn } from "./turns";
import { contentsOf, Vfs } from "./vfs";

type Place = typeof Vfs.Service;

const Listing = Schema.fromJsonString(Schema.Array(EntrySchema));

const nameOf = (folder: string): string => `${encodeURIComponent(folder)}.json`;

/**
 * A place that is far away, whose folders can be listed without a network as
 * they were last seen. Only then: a place that answers, also with a no, is
 * believed, and a no makes it forget the folder. `near` holds a file for each.
 */
export const makeRemembered = (far: Place, near: Place): Place => {
  /** What is in `near`, so that the same is not written again. */
  const written = new Map<string, string>();
  const seen = new Map<string, readonly Entry[]>();
  const inTurn = pageTurn();

  const find = (folder: string) =>
    Effect.map(near.list(near.root), (entries) =>
      entries.find(
        (entry) => entry.kind === "file" && entry.name === nameOf(folder),
      ),
    );
  const remember = Effect.fnUntraced(function* (
    folder: string,
    entries: readonly Entry[],
  ) {
    seen.set(folder, entries);
    const name = nameOf(folder);
    const text = Schema.encodeSync(Listing)(entries);
    if (!isName(name) || written.get(folder) === text) return;
    const contents = contentsOf(new Blob([text]));
    const before = yield* find(folder);
    yield* before
      ? near.replace(before.id, contents)
      : near.create({ folder: near.root, name, ...contents });
    written.set(folder, text);
  });
  const recall = Effect.fnUntraced(function* (folder: string) {
    const kept = yield* find(folder);
    if (!kept) return yield* new Unavailable({ message: "Never seen" });
    const file = yield* near.file(kept.id);
    const text = yield* Effect.tryPromise(() => file.text());
    const entries = yield* Schema.decodeUnknownEffect(Listing)(text);
    seen.set(folder, entries);
    return entries;
  });
  const forget = Effect.fnUntraced(function* (folder: string) {
    seen.delete(folder);
    written.delete(folder);
    const kept = yield* find(folder);
    if (kept) yield* near.remove(kept.id);
  });
  /** What this page did itself needs no new look at the folder. */
  const update = (
    isIn: (folder: string, entries: readonly Entry[]) => boolean,
    run: (entries: readonly Entry[]) => readonly Entry[],
  ) =>
    Effect.suspend(() =>
      Effect.forEach(
        [...seen].filter(([folder, entries]) => isIn(folder, entries)),
        ([folder, entries]) => remember(folder, run(entries)),
        { discard: true },
      ),
    ).pipe(inTurn, Effect.ignore);
  const added = (folder: string) => (entry: Entry) =>
    update(
      (id) => id === folder,
      (entries) => [...entries.filter(({ id }) => id !== entry.id), entry],
    );
  const has = (id: string) => (_: string, entries: readonly Entry[]) =>
    entries.some((entry) => entry.id === id);
  const changed = (next: Entry) =>
    update(has(next.id), (entries) =>
      entries.map((entry) => (entry.id === next.id ? next : entry)),
    );

  return Vfs.from({
    ...far,
    list: (folder) =>
      far.list(folder).pipe(
        Effect.tap((entries) =>
          Effect.ignore(inTurn(remember(folder, entries))),
        ),
        Effect.tapError(({ _tag }) =>
          _tag === "Unavailable"
            ? Effect.void
            : Effect.ignore(inTurn(forget(folder))),
        ),
        Effect.catchTag("Unavailable", (error) =>
          Effect.mapError(recall(folder), () => error),
        ),
      ),
    stat: (id) =>
      Effect.catchTag(far.stat(id), "Unavailable", (error) => {
        const entry = [...seen.values()].flat().find((one) => one.id === id);
        return entry ? Effect.succeed(entry) : Effect.fail(error);
      }),
    create: <E>(file: NewFile<E>) =>
      Effect.tap(far.create(file), added(file.folder)),
    makeFolder: (folder, name) =>
      Effect.tap(far.makeFolder(folder, name), added(folder)),
    replace: <E>(id: string, contents: NewContents<E>) =>
      Effect.tap(far.replace(id, contents), changed),
    patch: (id, change) => Effect.tap(far.patch(id, change), changed),
    remove: (id) =>
      Effect.tap(far.remove(id), () =>
        update(has(id), (entries) => entries.filter((one) => one.id !== id)),
      ),
  });
};
