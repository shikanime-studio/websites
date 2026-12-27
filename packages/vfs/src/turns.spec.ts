import type { Turn } from "./turns";
import { Effect, Fiber } from "effect";
import { describe, expect, it } from "vitest";
import { browserTurn, pageTurn } from "./turns";

/** The Web Locks of a browser, as far as they are used: Node 22 has none. */
function fakeLocks() {
  const last = new Map<string, Promise<unknown>>();
  const request = async (
    name: string,
    { signal }: { signal: AbortSignal },
    run: () => Promise<void>,
  ) => {
    const before = last.get(name) ?? Promise.resolve();
    const mine = before.then(async () => {
      if (signal.aborted) throw new DOMException("Aborted", "AbortError");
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

const pages: ReadonlyArray<readonly [string, () => readonly [Turn, Turn]]> = [
  [
    "pageTurn",
    () => {
      const turn = pageTurn();
      return [turn, turn];
    },
  ],
  [
    "browserTurn",
    () => {
      const locks = fakeLocks();
      return [browserTurn("a", locks), browserTurn("a", locks)];
    },
  ],
];

describe.each(pages)("%s", (_, open) => {
  it("runs one at a time, and goes on after one that failed", () =>
    Effect.gen(function* () {
      const turns = open();
      let running = 0;
      let most = 0;
      const work = Effect.gen(function* () {
        most = Math.max(most, ++running);
        yield* Effect.sleep(1);
        running--;
        return yield* Effect.fail("no");
      });
      const errors = yield* Effect.forEach(
        [0, 1, 0, 1],
        (index) => Effect.flip(turns[index]!(work)),
        { concurrency: "unbounded" },
      );
      expect(errors).toEqual(["no", "no", "no", "no"]);
      expect(most).toBe(1);
    }).pipe(Effect.runPromise));

  it("lets the next go when one is called off, waiting or running", () =>
    Effect.gen(function* () {
      const [one, other] = open();
      const running = yield* Effect.forkChild(one(Effect.never));
      yield* Effect.sleep(1);
      const waiting = yield* Effect.forkChild(other(Effect.never));
      yield* Effect.sleep(1);
      yield* Fiber.interrupt(waiting);
      yield* Fiber.interrupt(running);
      expect(yield* other(Effect.succeed("done"))).toBe("done");
    }).pipe(Effect.runPromise));
});
