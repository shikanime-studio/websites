// @vitest-environment jsdom
import { Effect, Exit, Fiber } from "effect";
import { TestClock } from "effect/testing";
import { expect, it } from "vitest";
import { openQuietly } from "./quiet-page";

const frame = () => document.querySelector("iframe");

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
      // jsdom loads no page of another site.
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
