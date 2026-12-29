// @vitest-environment node
import { Deferred, Effect, Fiber } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { makeTurns } from "./turns";

/** Lets everything that can go on do so. */
const rest = Effect.promise(
  () => new Promise<void>((done) => setTimeout(done)),
);

const distance = fc.oneof(fc.nat(20), fc.constant(Infinity));
const distances = fc.array(distance, { maxLength: 12 });
const atOnce = fc.integer({ min: 1, max: 4 });

/** Work that says when it starts, and ends when it is told to. */
const makeWork = (count: number) => {
  const started: number[] = [];
  const ends = Array.from(Array.from({ length: count }).keys(), () =>
    Deferred.makeUnsafe<void>(),
  );
  const work = (index: number) =>
    Effect.andThen(
      Effect.sync(() => void started.push(index)),
      Deferred.await(ends[index]!),
    );
  return { started, ends, work };
};

describe("turns", () => {
  it("go to the nearest that waits, and never to more than fit", async () => {
    await fc.assert(
      fc.property(atOnce, distances, (atOnce, far) =>
        Effect.gen(function* () {
          const turns = makeTurns(atOnce);
          const { started, ends, work } = makeWork(far.length);
          let isOpen = false;
          for (const [index, one] of far.entries()) {
            yield* Effect.forkChild(
              turns.take(work(index), () => (isOpen ? one : Infinity)),
            );
          }
          yield* rest;
          expect(started).toEqual([]);

          isOpen = true;
          turns.look();
          const near = [...far.keys()].filter((i) => far[i] !== Infinity);
          const order = near.sort((a, b) => far[a]! - far[b]! || a - b);
          for (let done = 0; done < order.length; done++) {
            yield* rest;
            expect(started).toEqual(order.slice(0, done + atOnce));
            yield* Deferred.succeed(ends[order[done]!]!, undefined);
          }
          yield* rest;
          expect(started).toEqual(order);
        }).pipe(Effect.scoped, Effect.runPromise),
      ),
    );
  });

  it("are not lost by work that fails or is called off", async () => {
    const fate = fc.constantFrom("called off", "fails", "ends");
    await fc.assert(
      fc.property(atOnce, fc.array(fate), (atOnce, fates) =>
        Effect.gen(function* () {
          const turns = makeTurns(atOnce);
          for (const fate of fates) {
            const work = {
              "called off": Effect.never,
              fails: Effect.fail("no"),
              ends: Effect.void,
            }[fate];
            const fiber = yield* Effect.forkChild(turns.take(work, () => 0));
            if (fate === "called off") yield* Fiber.interrupt(fiber);
          }
          yield* rest;
          const { started, work } = makeWork(atOnce + 1);
          for (let i = 0; i <= atOnce; i++) {
            yield* Effect.forkChild(turns.take(work(i), () => i));
          }
          yield* rest;
          expect(started).toHaveLength(atOnce);
        }).pipe(Effect.runPromise),
      ),
    );
  });
});
