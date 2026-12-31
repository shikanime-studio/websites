import type { Shared } from "./room";
import { Duration, Effect, Fiber, Stream } from "effect";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { position } from "../../testings/places";
// @vitest-environment node
import { usual } from "../../testings/policy";
import { makeRoom } from "./room";

const userId = fc.constantFrom("aiko", "ren", "mika");
const connection = fc.constantFrom("phone", "tablet", "laptop");

const step = fc.oneof(
  {
    weight: 3,
    arbitrary: fc.record({
      do: fc.constant("share" as const),
      userId,
      connection,
      position,
    }),
  },
  fc.record({ do: fc.constant("leave" as const), connection }),
  fc.record({ do: fc.constant("forget" as const), userId }),
  fc.record({
    do: fc.constant("wait" as const),
    // Whole looks of the room at who is still there.
    seconds: fc.integer({ min: 1, max: 40 }).map((times) => times * 10),
  }),
);

describe("the room of a sortie", () => {
  it("shows the last position of who shares, until they leave or go silent", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(step, { maxLength: 20 }),
        fc.integer({ min: 1, max: 60 }),
        (steps, looks) =>
          Effect.gen(function* () {
            const kept = looks * 10_000;
            const room = yield* makeRoom({
              lookedEvery: Duration.seconds(10),
              positionKeptFor: Duration.millis(kept),
            });
            let shown: readonly Shared[] = [];
            const watching = yield* Effect.forkChild(
              Stream.runForEach(room.people, (people) =>
                Effect.sync(() => {
                  shown = people;
                }),
              ),
            );
            let expected: Shared[] = [];
            let now = 0;
            for (const each of steps) {
              if (each.do === "share") {
                const { userId, connection, position } = each;
                const shared = { userId, name: userId, connection, position };
                yield* room.share(shared);
                expected = [
                  ...expected.filter((one) => one.userId !== userId),
                  { ...shared, seenAt: now },
                ];
              } else if (each.do === "leave") {
                yield* room.leave(each.connection);
                expected = expected.filter(
                  (one) => one.connection !== each.connection,
                );
              } else if (each.do === "forget") {
                yield* room.forget(each.userId);
                expected = expected.filter((one) => one.userId !== each.userId);
              } else {
                now += each.seconds * 1000;
                yield* TestClock.adjust(each.seconds * 1000);
                expected = expected.filter((one) => one.seenAt > now - kept);
              }
              yield* TestClock.adjust(0);
              expect(shown).toEqual(expected);
            }
            yield* Fiber.interrupt(watching);
          }).pipe(Effect.provide(TestClock.layer()), Effect.runPromise),
      ),
      { numRuns: 60 },
    );
  });

  it("says once that something is new", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(fc.constantFrom("a", "b", "c")), (asked) =>
        Effect.gen(function* () {
          const room = yield* makeRoom({ ...usual.live, ...usual.room });
          const answers = yield* Effect.forEach(asked, room.isFirst);
          expect(answers).toEqual(
            asked.map((what, index) => asked.indexOf(what) === index),
          );
        }).pipe(Effect.runPromise),
      ),
    );
  });
});
