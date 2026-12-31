import { Effect, Exit, Fiber } from "effect";
import { TestClock } from "effect/testing";
import { afterEach, beforeEach, expect, it } from "vitest";
import { openQuietly } from "./quiet-page";

const frame = () => document.querySelector("iframe");

/**
 * The browser loads a page of its own when an address can't be reached, and how
 * soon depends on the network. Only the tests say here that a page has come.
 */
const keepOut = (event: Event) => {
  if (event.isTrusted) event.stopImmediatePropagation();
};
beforeEach(() => document.addEventListener("load", keepOut, true));
afterEach(() => document.removeEventListener("load", keepOut, true));

it("ends once the page is there, and leaves nothing behind", async () => {
  const opened = Effect.runPromise(openQuietly("https://never.test/"));
  await expect.poll(frame).not.toBeNull();
  expect(frame()?.hidden).toBe(true);
  frame()?.dispatchEvent(new Event("load"));
  await opened;
  expect(frame()).toBeNull();
});

it("gives up on a page that never comes", async () => {
  const exit = await Effect.runPromise(
    Effect.gen(function* () {
      const fiber = yield* Effect.forkChild(
        openQuietly("https://never.test/"),
        { startImmediately: true },
      );
      yield* TestClock.adjust("16 seconds");
      return yield* Fiber.await(fiber);
    }).pipe(Effect.provide(TestClock.layer())),
  );
  expect(Exit.isFailure(exit)).toBe(true);
  expect(frame()).toBeNull();
});
