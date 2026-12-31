import { Duration, Effect, Exit, Fiber } from "effect";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { afterEach, beforeEach, expect, it } from "vitest";
import { openQuietly } from "./quiet-page";

const frame = () => document.querySelector("iframe");

/** A page that can't be reached loads too: the browser's own, that says so. */
const dropOwnLoad = (event: Event) => {
  if (event.isTrusted) event.stopImmediatePropagation();
};

beforeEach(() => {
  document.addEventListener("load", dropOwnLoad, { capture: true });
});
afterEach(() => {
  document.removeEventListener("load", dropOwnLoad, { capture: true });
});

it("ends once the page is there, and leaves nothing behind", async () => {
  const opened = Effect.runPromise(openQuietly("https://never.test/"));
  await expect.poll(frame).not.toBeNull();
  expect(frame()?.hidden).toBe(true);
  frame()?.dispatchEvent(new Event("load"));
  await opened;
  expect(frame()).toBeNull();
});

it("gives up on a page that never comes, and not before", async () => {
  await fc.assert(
    fc.asyncProperty(fc.integer({ min: 2, max: 100 }), async (seconds) => {
      const exit = await Effect.runPromise(
        Effect.gen(function* () {
          const within = Duration.seconds(seconds);
          const fiber = yield* Effect.forkChild(
            openQuietly("https://never.test/", { within }),
            { startImmediately: true },
          );
          yield* TestClock.adjust(Duration.seconds(seconds - 1));
          expect(frame()).not.toBeNull();
          yield* TestClock.adjust(Duration.seconds(1));
          return yield* Fiber.await(fiber);
        }).pipe(Effect.provide(TestClock.layer())),
      );
      expect(Exit.isFailure(exit)).toBe(true);
      expect(frame()).toBeNull();
    }),
    { numRuns: 20 },
  );
});
