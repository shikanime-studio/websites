import type { FileEntry } from "./entry";
import type { ReadError } from "./errors";
import type { Contents } from "./vfs";
import { Effect, Semaphore, Stream } from "effect";
import { Cut, marked } from "./cut";
import { layerPrivate } from "./directory";
import { isName } from "./entry";
import { Full, NameTaken } from "./errors";
import { makeMemory } from "./memory";
import { sharedByName } from "./shared";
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

/** The copies of a tier in memory, from the one not used for longest. */
const copiesOf = Effect.fnUntraced(function* ({ place, room }: Tier) {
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

  return {
    ...{ copies, held, drop, makeRoom },
    /** Keeps room for a copy before it is there, so that others leave it. */
    reserve: (name: string, size: number) => {
      used += size;
      held.add(name);
    },
    giveUp: (name: string, size: number) => {
      used -= size;
      held.delete(name);
    },
  };
});

type Copies = Effect.Success<ReturnType<typeof copiesOf>>;

const takeFrom = ({ place, isLending }: Tier, { copies, held, drop }: Copies) =>
  /** Nothing when there is no copy, or none that can be read. */
  Effect.fnUntraced(function* (name: string, size?: number) {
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

/** What another page has made in the meantime, if it is the same. */
const sameIn = <E>(place: Place, name: string, size: number, error: E) =>
  Effect.flatMap(filesIn(place), (files) => {
    const other = files.find((file) => file.name === name);
    return other?.size === size ? Effect.succeed(other) : Effect.fail(error);
  });

/** Puts a copy where there is room for it. */
const putInto = (
  { place, room }: Tier,
  { copies, makeRoom, reserve, giveUp }: Copies,
) =>
  Effect.fnUntraced(function* <E>(name: string, contents: Contents<E>) {
    const { size } = contents;
    if (size > room) return yield* new Full();
    yield* makeRoom(size);
    const create = place.create({ folder: place.root, name, ...contents });
    reserve(name, size);
    const copy = yield* create.pipe(
      // The browser has less room than that.
      Effect.catchIf(isFull, () => Effect.andThen(makeRoom(size, 0), create)),
      Effect.catchIf(isNameTaken, (error) => sameIn(place, name, size, error)),
      Effect.onError(() => Effect.sync(() => giveUp(name, size))),
    );
    copies.set(name, copy);
  });

const openShelf = Effect.fnUntraced(function* (tier: Tier) {
  const kept = yield* copiesOf(tier);
  return {
    take: takeFrom(tier, kept),
    put: putInto(tier, kept),
    drop: kept.drop,
    room: tier.room,
    letGo: (name: string) => void kept.held.delete(name),
  };
});

type Shelf = Effect.Success<ReturnType<typeof openShelf>>;

/** The shelves of all tiers that can be used in this browser. */
const openShelves = (tiers: ReadonlyArray<Effect.Effect<Tier, ReadError>>) =>
  Effect.forEach(tiers, (tier) =>
    tier.pipe(
      Effect.flatMap(openShelf),
      Effect.map((shelf) => [shelf]),
      Effect.catch((error) =>
        Effect.as(Effect.logWarning("No copies are kept here:", error), []),
      ),
    ),
  ).pipe(Effect.map((opened) => opened.flat()));

/** The first copy there is, which goes up to the faster tiers if small. */
const lookIn = (shelves: readonly Shelf[]) =>
  Effect.fnUntraced(function* (name: string, size?: number) {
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

/** Takes contents from where they come, into the slowest tier with room. */
const fetchInto = (shelves: readonly Shelf[]) =>
  Effect.fnUntraced(function* <E, R>(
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
  const shelves = yield* openShelves(tiers);
  const look = lookIn(shelves);
  const fetch = fetchInto(shelves);
  const inTurn = turnsByName();
  const share = sharedByName<File>();
  const downloads = yield* Semaphore.make(Downloads);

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
     * once for all who want it at that time, also when the first of them leaves.
     * With `size`, a copy that is not as long is none.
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
      }).pipe(inTurn(name), (got) => share(`${String(size)} ${name}`, got)),
  };
});

export type Tiers = Effect.Success<ReturnType<typeof makeTiers>>;
