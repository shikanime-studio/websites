import { Effect, Fiber } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { withLock } from "./browser-lock";

const tasks = (count: number) =>
  Effect.promise(async () => {
    for (let task = 0; task < count; task++) {
      await new Promise((resolve) => setImmediate(resolve));
    }
  });

/**
 * The Web Locks of a browser, as far as they are used: Node 22 has none. Like
 * Chromium, a request can be given its lock `delay` tasks after it was decided,
 * and an abort in between does not undo that.
 */
function slowLocks(delay: number) {
  const last = new Map<string, Promise<unknown>>();
  const request = (
    name: string,
    { signal }: { signal: AbortSignal },
    run: () => Promise<void> | undefined,
  ) => {
    const mine = (last.get(name) ?? Promise.resolve()).then(async () => {
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
      await Effect.runPromise(tasks(delay));
      await run();
    });
    last.set(
      name,
      mine.catch(() => {}),
    );
    return mine;
  };
  return { request } as unknown as LockManager;
}

const moment = fc.nat({ max: 6 });

describe("withLock", () => {
  it("runs one at a time, and lets go of who is called off at any moment", async () => {
    await fc.assert(
      fc.asyncProperty(
        moment,
        fc.array(
          fc.record({
            work: moment,
            calledOffAfter: fc.option(moment),
          }),
          { minLength: 1, maxLength: 6 },
        ),
        (delay, pages) =>
          Effect.gen(function* () {
            const lock = withLock(slowLocks(delay), "a");
            let running = 0;
            let most = 0;
            const done: number[] = [];
            const work = (index: number, length: number) =>
              Effect.gen(function* () {
                most = Math.max(most, ++running);
                yield* tasks(length);
                done.push(index);
              }).pipe(Effect.ensuring(Effect.sync(() => running--)));
            yield* Effect.forEach(
              pages,
              ({ work: length, calledOffAfter }, index) =>
                Effect.gen(function* () {
                  const page = yield* Effect.forkChild(
                    lock(work(index, length)),
                  );
                  if (calledOffAfter === null) return yield* Fiber.join(page);
                  yield* tasks(calledOffAfter);
                  yield* Fiber.interrupt(page);
                }),
              { concurrency: "unbounded" },
            );
            expect(yield* lock(Effect.succeed("next"))).toBe("next");
            expect(most).toBeLessThanOrEqual(1);
            expect(done).toEqual([...done].sort((a, b) => a - b));
            const stayed = pages.flatMap(({ calledOffAfter }, index) =>
              calledOffAfter === null ? [index] : [],
            );
            expect(done).toEqual(expect.arrayContaining(stayed));
          }).pipe(Effect.timeout("2 seconds"), Effect.runPromise),
      ),
    );
  });
});
