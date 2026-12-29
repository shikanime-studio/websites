import type { FileEntry } from "./entry";
import type { ReadError } from "./errors";
import type { Contents } from "./vfs";
import { Effect, Semaphore, Stream } from "effect";
import { Cut, marked } from "./cut";
import { layerPrivate } from "./directory";
import { isName } from "./entry";
import { Full, NameTaken } from "./errors";
import { makeMemory } from "./memory";
import { turnsByName } from "./turns";
import { contentsOf, measured, Vfs } from "./vfs";

type Place = typeof Vfs.Service;

/** A place for copies. */
export interface Tier {
  readonly place: Place;
  /** Bytes it is meant to hold. The oldest copies make room for new ones. */
  readonly room: number;
  /** A file that it gave out cannot be read once its copy is gone. */
  readonly isLending: boolean;
}

/** Copies that go with the page. */
export const memoryTier = (room: number): Effect.Effect<Tier> =>
  Effect.map(makeMemory, (place) => ({ place, room, isLending: false }));

/** Copies in the browser's own storage, for the next visit. */
export const privateTier = (
  name: string,
  room: number,
): Effect.Effect<Tier, ReadError> =>
  Effect.map(Effect.provide(Vfs, layerPrivate(name)), (place) => ({
    ...{ place, room, isLending: true },
  }));

/** Contents on their way at once. More would each take longer. */
const Downloads = 4;
/** A copy goes up to a faster tier when it takes no more of it than this. */
const SmallPart = 1 / 8;

const filesIn = (place: Place) =>
  Effect.map(place.list(place.root), (entries) =>
    entries.filter((entry): entry is FileEntry => entry.kind === "file"),
  );

const isFull = (error: unknown): boolean => error instanceof Full;
const isNameTaken = (error: unknown): boolean => error instanceof NameTaken;

/** The copies of one tier, from the one that was not used for longest. */
const openShelf = Effect.fnUntraced(function* ({
  place,
  room,
  isLending,
}: Tier) {
  const found = yield* Effect.orElseSucceed(filesIn(place), () => []);
  const copies = new Map(
    [...found]
      .sort((a, b) => a.modifiedAt - b.modifiedAt)
      .map((copy) => [copy.name, copy]),
  );
  let used = found.reduce((sum, { size }) => sum + size, 0);
  /** Those that someone may be reading. */
  const held = new Set<string>();

  const drop = (name: string) =>
    Effect.suspend(() => {
      const copy = copies.get(name);
      if (!copy) return Effect.void;
      copies.delete(name);
      used -= copy.size;
      return Effect.ignore(place.remove(copy.id));
    });
  const makeRoom = Effect.fnUntraced(function* (size: number, limit = room) {
    for (const name of [...copies.keys()]) {
      if (used + size <= limit) return;
      if (!held.has(name)) yield* drop(name);
    }
  });
  yield* makeRoom(0);

  /** Nothing when there is no copy, or none that can be read. */
  const take = Effect.fnUntraced(function* (name: string, size?: number) {
    const copy = copies.get(name);
    if (!copy) return null;
    // A page that closed while it was written left an empty one.
    const isWhole = size === undefined ? copy.size > 0 : copy.size === size;
    held.add(name);
    const file = isWhole
      ? yield* Effect.orElseSucceed(place.file(copy.id), () => null)
      : null;
    if (!isLending || !file) held.delete(name);
    if (!file) {
      yield* drop(name);
      return null;
    }
    // The last one is the newest.
    copies.delete(name);
    copies.set(name, copy);
    return file;
  });

  const put = Effect.fnUntraced(function* <E>(
    name: string,
    contents: Contents<E>,
  ) {
    const { size } = contents;
    if (size > room) return yield* new Full();
    yield* makeRoom(size);
    const create = place.create({ folder: place.root, name, ...contents });
    // Taken before it is there, so that others leave it its room.
    used += size;
    held.add(name);
    const copy = yield* create.pipe(
      // The browser has less room than that.
      Effect.catchIf(isFull, () => Effect.andThen(makeRoom(size, 0), create)),
      Effect.catchIf(isNameTaken, (error) =>
        // Another page has made it in the meantime.
        Effect.flatMap(filesIn(place), (files) => {
          const other = files.find((file) => file.name === name);
          return other?.size === size
            ? Effect.succeed(other)
            : Effect.fail(error);
        }),
      ),
      Effect.onError(() =>
        Effect.sync(() => {
          used -= size;
          held.delete(name);
        }),
      ),
    );
    copies.set(name, copy);
  });

  const letGo = (name: string) => void held.delete(name);
  return { take, put, drop, room, letGo };
});

/**
 * Copies of contents, in several places from the fastest to the slowest. What
 * is asked for comes from the first that has it. What none has is fetched into
 * the slowest, which has the most room, and goes up when it is asked for again
 * and small. Nothing that goes wrong with a copy is a reason to fail.
 *
 * A name stands for one content for ever: put its revision in it.
 */
export const makeTiers = Effect.fnUntraced(function* (
  tiers: ReadonlyArray<Effect.Effect<Tier, ReadError>>,
) {
  const opened = yield* Effect.forEach(tiers, (tier) =>
    tier.pipe(
      Effect.flatMap(openShelf),
      Effect.map((shelf) => [shelf]),
      Effect.catch((error) =>
        Effect.as(Effect.logWarning("No copies are kept here:", error), []),
      ),
    ),
  );
  const shelves = opened.flat();
  const inTurn = turnsByName();
  const downloads = yield* Semaphore.make(Downloads);

  const look = Effect.fnUntraced(function* (name: string, size?: number) {
    for (const [index, shelf] of shelves.entries()) {
      const file = yield* shelf.take(name, size);
      if (!file) continue;
      for (const faster of shelves.slice(0, index)) {
        if (file.size > faster.room * SmallPart) continue;
        yield* Effect.ignoreCause(faster.put(name, contentsOf(file)));
        faster.letGo(name);
      }
      return file;
    }
    return null;
  });

  const fetch = Effect.fnUntraced(function* <E, R>(
    name: string,
    contents: Effect.Effect<Contents<E>, E, R>,
  ) {
    const given = yield* contents;
    const { size } = given;
    const whole = marked({ size, bytes: measured(given) });
    for (const shelf of [...shelves].reverse()) {
      const isThere = yield* shelf.put(name, whole).pipe(
        Effect.as(true),
        Effect.catch((error) =>
          error instanceof Cut
            ? Effect.fail(error.cause)
            : Effect.succeed(false),
        ),
      );
      const file = isThere ? yield* shelf.take(name, size) : null;
      if (file) return file;
    }
    const chunks = yield* Stream.runCollect(measured(given));
    return new File(chunks, name);
  });

  return {
    /** Removes the copy with this name. */
    drop: (name: string): Effect.Effect<void> =>
      inTurn(name)(
        Effect.forEach(shelves, (shelf) => shelf.drop(name), { discard: true }),
      ),
    /** The copy with this name, or nothing. */
    find: (name: string, size?: number): Effect.Effect<File | null> =>
      inTurn(name)(look(name, size)),
    /**
     * The copy with this name. Only when there is none, `contents` is asked, and
     * once for all who want it at that time. With `size`, a copy that is not as
     * long is none.
     */
    get: <E, R>(
      name: string,
      contents: Effect.Effect<Contents<E>, E, R>,
      size?: number,
    ) =>
      Effect.gen(function* () {
        const file = isName(name) ? yield* look(name, size) : null;
        return (
          file ??
          (yield* Semaphore.withPermit(downloads, fetch(name, contents)))
        );
      }).pipe(inTurn(name)),
  };
});

export type Tiers = Effect.Success<ReturnType<typeof makeTiers>>;
