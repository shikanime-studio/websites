import { Effect, Fiber, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { otherWindows } from "./other-windows";

describe("otherWindows", () => {
  it("hears of each photo from the others, and never from itself", async () => {
    await fc.assert(
      fc.property(
        fc.uuid(),
        fc.array(fc.string(), { minLength: 1, maxLength: 5 }),
        (name, keys) =>
          Effect.gen(function* () {
            const [mine, yours] = [otherWindows(name), otherWindows(name)];
            const heard = yield* yours.told.pipe(
              Stream.take(keys.length),
              Stream.runCollect,
              Effect.forkChild({ startImmediately: true }),
            );
            yield* yours.tell("its own");
            yield* Effect.forEach(keys, mine.tell);
            expect([...(yield* Fiber.join(heard))]).toEqual(keys);
          }).pipe(Effect.runPromise),
      ),
      { numRuns: 20 },
    );
  });
});
