import type { Tier } from "./tiers";
import type { Vfs } from "./vfs";
import { Deferred, Effect, Fiber, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Full, Unavailable } from "./errors";
import { makeMemory } from "./memory";
import { makeTiers } from "./tiers";
import { contentsOf } from "./vfs";

type Place = typeof Vfs.Service;

const no = new Unavailable({ message: "No" });
const tier = (place: Place, room: number, isLending = false) =>
  Effect.succeed<Tier>({ place, room, isLending });
const given = (text: string) => Effect.succeed(contentsOf(new Blob([text])));
const text = (file: File | null) =>
  Effect.promise(async () => (file ? await file.text() : null));
const namesIn = (place: Place) =>
  Effect.map(place.list(place.root), (all) => all.map(({ name }) => name));
const usedIn = (place: Place) =>
  Effect.map(place.list(place.root), (all) =>
    all.reduce((sum, one) => sum + (one.kind === "file" ? one.size : 0), 0),
  );

describe("makeTiers", () => {
  it("always gives the contents of the name, and keeps to the room", async () => {
    const asked = fc.array(
      fc.record({ name: fc.nat(6), isNew: fc.boolean() }),
      { maxLength: 25 },
    );
    const contentOf = (name: number) => String(name).repeat(name * 5);
    await fc.assert(
      fc.asyncProperty(
        asked,
        fc.array(fc.nat(80), { maxLength: 3 }),
        (all, rooms) =>
          Effect.gen(function* () {
            const places = yield* Effect.forEach(rooms, () => makeMemory);
            const open = makeTiers(
              places.map((place, index) => tier(place, rooms[index]!)),
            );
            let tiers = yield* open;
            for (const { name, isNew } of all) {
              // The next visit finds what this one has left.
              if (isNew) tiers = yield* open;
              const file = yield* tiers.get(`${name}`, given(contentOf(name)));
              expect(yield* text(file)).toBe(contentOf(name));
              for (const [index, place] of places.entries()) {
                expect(yield* usedIn(place)).toBeLessThanOrEqual(rooms[index]!);
              }
            }
          }).pipe(Effect.runPromise),
      ),
    );
  });

  it("fetches into the slowest, and takes up what is asked for again", () =>
    Effect.gen(function* () {
      const [fast, slow] = [yield* makeMemory, yield* makeMemory];
      const tiers = yield* makeTiers([tier(fast, 80), tier(slow, 1000)]);
      const large = "x".repeat(11);
      yield* tiers.get("small", given("one"));
      yield* tiers.get("large", given(large));
      expect(yield* namesIn(fast)).toEqual([]);
      expect(yield* namesIn(slow)).toEqual(["small", "large"]);
      expect(yield* text(yield* tiers.find("small"))).toBe("one");
      expect(yield* text(yield* tiers.find("large"))).toBe(large);
      // It would take too much of the fast one.
      expect(yield* namesIn(fast)).toEqual(["small"]);
      for (const { id } of yield* slow.list(slow.root)) yield* slow.remove(id);
      expect(yield* text(yield* tiers.find("small"))).toBe("one");
      expect(yield* tiers.find("large")).toBeNull();
    }).pipe(Effect.runPromise));

  it("lets go of what was not asked for longest", () =>
    Effect.gen(function* () {
      const place = yield* makeMemory;
      const tiers = yield* makeTiers([tier(place, 9)]);
      for (const name of ["a", "b", "c", "a", "d"]) {
        yield* tiers.get(name, given("xxx"));
      }
      expect((yield* namesIn(place)).sort()).toEqual(["a", "c", "d"]);
    }).pipe(Effect.runPromise));

  it("does not take away a file that someone may be reading", () =>
    Effect.gen(function* () {
      const place = yield* makeMemory;
      const open = makeTiers([tier(place, 3, true)]);
      const tiers = yield* open;
      yield* tiers.get("a", given("xxx"));
      yield* tiers.get("b", given("yyy"));
      expect(yield* namesIn(place)).toEqual(["a", "b"]);
      // On the next visit nobody does.
      yield* open;
      expect(yield* usedIn(place)).toBeLessThanOrEqual(3);
    }).pipe(Effect.runPromise));

  it("goes on without tiers that are full, broken or not there", () =>
    Effect.gen(function* () {
      const memory = yield* makeMemory;
      const full: Place = {
        ...(yield* makeMemory),
        create: () => Effect.fail(new Full()),
      };
      const broken: Place = {
        ...(yield* makeMemory),
        list: () => Effect.fail(no),
        create: () => Effect.fail(no),
      };
      const tiers = yield* makeTiers([
        tier(memory, 100),
        ...[tier(full, 100), tier(broken, 100), Effect.fail(no)],
      ]);
      expect(yield* text(yield* tiers.get("a", given("one")))).toBe("one");
      expect(yield* namesIn(memory)).toEqual(["a"]);
      const none = yield* makeTiers([]);
      expect(yield* text(yield* none.get("a", given("one")))).toBe("one");
      expect(yield* none.find("a")).toBeNull();
    }).pipe(Effect.runPromise));

  it("goes on with a download when who asked first leaves", () =>
    Effect.gen(function* () {
      const tiers = yield* makeTiers([tier(yield* makeMemory, 100)]);
      const arrived = yield* Deferred.make<void>();
      let count = 0;
      const slow = Effect.suspend(() => {
        count++;
        return Effect.andThen(Deferred.await(arrived), given("one"));
      });
      const ask = Effect.forkChild(tiers.get("a", slow), {
        startImmediately: true,
      });
      const [first, second] = [yield* ask, yield* ask];
      yield* Effect.yieldNow;
      yield* Fiber.interrupt(first);
      yield* Deferred.succeed(arrived, undefined);
      expect(yield* text(yield* Fiber.join(second))).toBe("one");
      expect(count).toBe(1);
    }).pipe(Effect.runPromise));

  it("asks once for the same name, and says why it failed", () =>
    Effect.gen(function* () {
      const [fast, slow] = [yield* makeMemory, yield* makeMemory];
      const tiers = yield* makeTiers([tier(fast, 100), tier(slow, 100)]);
      let count = 0;
      const once = Effect.andThen(
        Effect.sync(() => void count++),
        given("one"),
      );
      const files = yield* Effect.all(
        [1, 2, 3].map(() => tiers.get("a", once)),
        { concurrency: "unbounded" },
      );
      expect(yield* Effect.forEach(files, text)).toEqual(["one", "one", "one"]);
      expect(count).toBe(1);
      let reads = 0;
      const cut = {
        size: 3,
        bytes: Stream.suspend(() => {
          reads++;
          return Stream.fail("cut" as const);
        }),
      };
      expect(yield* Effect.flip(tiers.get("b", Effect.succeed(cut)))).toBe(
        "cut",
      );
      // Another tier would not have helped.
      expect(reads).toBe(1);
      expect(yield* namesIn(slow)).toEqual(["a"]);
    }).pipe(Effect.runPromise));
});
