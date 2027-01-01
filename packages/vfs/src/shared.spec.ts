import { Deferred, Effect, Exit, Fiber } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sharedByName } from "./shared";

/** Work that ends when it is told to, and counts how often it began. */
const makeWork = Effect.gen(function* () {
  const end = yield* Deferred.make<string, "broken">();
  const seen = { begun: 0, stopped: 0 };
  const work = Effect.suspend(() => {
    seen.begun++;
    return Deferred.await(end);
  }).pipe(Effect.onInterrupt(() => Effect.sync(() => void seen.stopped++)));
  return { end, seen, work };
});

/** Who leaves before the end, in the order in which they came. */
const leaving = fc.array(fc.boolean(), { minLength: 1, maxLength: 6 });

describe("sharedByName", () => {
  it("is done once while anyone waits, and stops when nobody does", () =>
    fc.assert(
      fc.asyncProperty(leaving, (leaves) =>
        Effect.gen(function* () {
          const { end, seen, work } = yield* makeWork;
          const share = sharedByName<string>();
          const fibers = yield* Effect.forEach(leaves, () =>
            Effect.forkChild(share("a", work), { startImmediately: true }),
          );
          yield* Effect.yieldNow;
          for (const [index, fiber] of fibers.entries()) {
            if (leaves[index]) yield* Fiber.interrupt(fiber);
          }
          const isLeft = leaves.includes(false);
          expect(seen).toEqual({ begun: 1, stopped: isLeft ? 0 : 1 });
          yield* Deferred.succeed(end, "done");
          for (const [index, fiber] of fibers.entries()) {
            const exit = yield* Fiber.await(fiber);
            if (!leaves[index]) expect(exit).toEqual(Exit.succeed("done"));
          }
          // What is over is not shared any more.
          expect(yield* share("a", work)).toBe("done");
          expect(seen.begun).toBe(2);
        }).pipe(Effect.runPromise),
      ),
    ));

  it("lets the others try for themselves when it fails", () =>
    Effect.gen(function* () {
      const { end, seen, work } = yield* makeWork;
      const share = sharedByName<string>();
      const first = yield* Effect.forkChild(share("a", work), {
        startImmediately: true,
      });
      const others = yield* Effect.forEach([1, 2], () =>
        Effect.forkChild(share("a", Effect.succeed("mine")), {
          startImmediately: true,
        }),
      );
      const elsewhere = yield* share("b", Effect.succeed("b"));
      expect(elsewhere).toBe("b");
      yield* Deferred.fail(end, "broken");
      expect(yield* Effect.flip(Fiber.join(first))).toBe("broken");
      for (const other of others) expect(yield* Fiber.join(other)).toBe("mine");
      expect(seen.begun).toBe(1);
    }).pipe(Effect.runPromise));
});
