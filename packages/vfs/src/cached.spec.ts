import type { Vfs } from "./vfs";
import { Effect, Fiber, Stream } from "effect";
import { describe, expect, it } from "vitest";
import { makeCached, within } from "./cached";
import { Unavailable } from "./errors";
import { makeMemory } from "./memory";
import { describeLaws } from "./testings/laws";
import { makeTiers } from "./tiers";
import { contentsOf } from "./vfs";

type Place = typeof Vfs.Service;

const no = new Unavailable({ message: "No" });
const add = (place: Place, name: string, text: string) =>
  place.create({
    ...{ folder: place.root, name },
    ...contentsOf(new Blob([text])),
  });
const textOf = (place: Place, id: string) =>
  Effect.flatMap(place.file(id), (file) => Effect.promise(() => file.text()));

/** Copies in one place, which has room for all of them. */
const copiesIn = (place: Place) =>
  makeTiers([Effect.succeed({ place, room: Infinity, isLending: true })]);
const cachedIn = (far: Place, near: Place) =>
  Effect.map(copiesIn(near), (tiers) => makeCached(far, tiers));

/** Counts what is downloaded. */
const counted = (place: Place) => {
  const counts = { reads: 0 };
  const far: Place = {
    ...place,
    read: (...asked) =>
      Stream.suspend(() => {
        counts.reads++;
        return place.read(...asked);
      }),
    file: (id) =>
      Effect.suspend(() => {
        counts.reads++;
        return place.file(id);
      }),
  };
  return { far, counts };
};

describeLaws(
  "files with copies nearby",
  Effect.gen(function* () {
    return yield* cachedIn(yield* makeMemory, yield* makeMemory);
  }),
);

describeLaws(
  "files whose copies cannot be written",
  Effect.gen(function* () {
    const near: Place = {
      ...(yield* makeMemory),
      list: () => Effect.fail(no),
      create: () => Effect.fail(no),
    };
    return yield* cachedIn(yield* makeMemory, near);
  }),
);

describe("makeCached", () => {
  it("downloads each content once, also on the next visit", () =>
    Effect.gen(function* () {
      const [there, near] = [yield* makeMemory, yield* makeMemory];
      const { id } = yield* add(there, "a.jpg", "one");
      const { far, counts } = counted(there);
      const first = yield* cachedIn(far, near);
      const texts = yield* Effect.all(
        [textOf(first, id), textOf(first, id), textOf(first, id)],
        { concurrency: "unbounded" },
      );
      expect(texts).toEqual(["one", "one", "one"]);
      const next = yield* cachedIn(far, near);
      const file = yield* next.file(id);
      const { name, modifiedAt } = (yield* there.stat(id)) as {
        name: string;
        modifiedAt: number;
      };
      expect([file.name, file.lastModified]).toEqual([name, modifiedAt]);
      expect(counts.reads).toBe(1);

      yield* there.replace(id, contentsOf(new Blob(["two"])));
      yield* next.list(next.root);
      expect(yield* textOf(next, id)).toBe("two");
      expect(counts.reads).toBe(2);
    }).pipe(Effect.runPromise));

  it("lets go of a download that nobody waits for, and starts it again", () =>
    Effect.gen(function* () {
      const [there, near] = [yield* makeMemory, yield* makeMemory];
      const { id } = yield* add(there, "a.jpg", "one");
      let isStuck = true;
      const far: Place = {
        ...there,
        read: (...asked) => (isStuck ? Stream.never : there.read(...asked)),
      };
      const cached = yield* cachedIn(far, near);
      const fiber = yield* Effect.forkChild(cached.file(id));
      yield* Effect.sleep(5);
      yield* Fiber.interrupt(fiber);
      isStuck = false;
      expect(yield* textOf(cached, id)).toBe("one");
    }).pipe(Effect.runPromise));

  it("downloads again what was cut off, or emptied by the browser", () =>
    Effect.gen(function* () {
      const [there, near] = [yield* makeMemory, yield* makeMemory];
      const { id, revision } = yield* add(there, "a.jpg", "one");
      yield* add(near, `${id} ${revision}`, "");
      const cached = yield* cachedIn(there, near);
      expect(yield* textOf(cached, id)).toBe("one");
      for (const copy of yield* near.list(near.root)) {
        yield* near.remove(copy.id);
      }
      expect(yield* textOf(cached, id)).toBe("one");
    }).pipe(Effect.runPromise));
});

describe("a cached place", () => {
  it("reads what it has a copy of without the far place", () =>
    Effect.gen(function* () {
      const [there, near] = [yield* makeMemory, yield* makeMemory];
      const { id } = yield* add(there, "a.jpg", "photo");
      let isAway = false;
      const far: Place = {
        ...there,
        read: (...asked) => (isAway ? Stream.fail(no) : there.read(...asked)),
        file: () => Effect.fail(no),
      };
      const cached = yield* cachedIn(far, near);
      expect(yield* textOf(cached, id)).toBe("photo");
      isAway = true;
      expect(yield* textOf(cached, id)).toBe("photo");
      const part = cached.read(id, { offset: 1, length: 3 });
      const text = yield* Stream.mkString(Stream.decodeText(part));
      expect(text).toBe("hot");
    }).pipe(Effect.runPromise));
});

describe("within", () => {
  it("has a folder for its root", () =>
    Effect.gen(function* () {
      const memory = yield* makeMemory;
      const { id } = yield* memory.makeFolder(memory.root, "shoot");
      const shoot = within(memory, id);
      yield* add(shoot, "a.jpg", "one");
      const names = (yield* shoot.list(shoot.root)).map(({ name }) => name);
      expect(names).toEqual(["a.jpg"]);
    }).pipe(Effect.runPromise));
});
