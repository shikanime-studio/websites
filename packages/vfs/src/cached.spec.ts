import type { Vfs } from "./vfs";
import { Effect, Fiber, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { makeCached, trim, within } from "./cached";
import { Unavailable } from "./errors";
import { describeLaws } from "./laws-fixture";
import { makeMemory } from "./memory";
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
    return yield* makeCached(yield* makeMemory, yield* makeMemory);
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
    return yield* makeCached(yield* makeMemory, near);
  }),
);

describe("makeCached", () => {
  it("downloads each content once, also on the next visit", () =>
    Effect.gen(function* () {
      const [there, near] = [yield* makeMemory, yield* makeMemory];
      const { id } = yield* add(there, "a.jpg", "one");
      const { far, counts } = counted(there);
      const first = yield* makeCached(far, near);
      const texts = yield* Effect.all(
        [textOf(first, id), textOf(first, id), textOf(first, id)],
        { concurrency: "unbounded" },
      );
      expect(texts).toEqual(["one", "one", "one"]);
      const next = yield* makeCached(far, near);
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
      const cached = yield* makeCached(far, near);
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
      const cached = yield* makeCached(there, near);
      expect(yield* textOf(cached, id)).toBe("one");
      for (const copy of yield* near.list(near.root)) {
        yield* near.remove(copy.id);
      }
      expect(yield* textOf(cached, id)).toBe("one");
    }).pipe(Effect.runPromise));
});

describe("trim", () => {
  it("keeps the newest that fit", async () => {
    const sizes = fc.array(fc.nat(20), { maxLength: 8 });
    await fc.assert(
      fc.asyncProperty(sizes, fc.nat(60), (all, room) =>
        Effect.gen(function* () {
          const memory = yield* makeMemory;
          const names: string[] = [];
          for (const [index, size] of all.entries()) {
            names.push((yield* add(memory, `${index}`, "x".repeat(size))).id);
          }
          // Later files are newer, which the clock is too coarse to tell.
          const place: Place = {
            ...memory,
            list: (folder) =>
              Effect.map(memory.list(folder), (entries) =>
                entries.map((entry) => ({
                  ...entry,
                  modifiedAt: names.indexOf(entry.id),
                })),
              ),
          };
          yield* trim(place, room);
          const kept = (yield* memory.list(memory.root)).map(({ id }) => id);
          let used = 0;
          const expected = names.filter((_, index) => {
            used = all.slice(index).reduce((sum, size) => sum + size, 0);
            return used <= room;
          });
          expect(kept).toEqual(expected);
        }).pipe(Effect.runPromise),
      ),
    );
  });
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
