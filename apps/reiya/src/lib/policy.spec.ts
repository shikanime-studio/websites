import { Settings } from "@shikanime-studio/std";
import { Duration, Effect, Exit } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { feedPolicy, pagePolicy, shownPolicy } from "./policy";

const read = (told: object) =>
  Effect.runSyncExit(Settings.decided(told)(feedPolicy));

it("holds together when Reiya is told nothing", () => {
  const usual = Effect.runSync(Settings.decided({})(feedPolicy));
  // A reading that waits for its source is not taken to be dead.
  expect(Duration.isGreaterThan(usual.runLasts, usual.patience)).toBe(true);
  expect(Duration.isGreaterThan(usual.runsKeptFor, usual.runLasts)).toBe(true);
  const shown = Effect.runSync(Settings.decided({})(shownPolicy));
  expect(shown.mostCharacters).toBeGreaterThan(0);
  const page = Effect.runSync(Settings.decided({})(pagePolicy));
  // What is kept is still there when it is time to read it again.
  expect(Duration.isGreaterThan(page.answersKeptFor, page.listsNewFor)).toBe(
    true,
  );
});

it("is changed by a variable, and by nothing that makes no sense", async () => {
  await fc.assert(
    fc.property(fc.integer({ min: 1, max: 1000 }), (some) => {
      const told = read({ FEED_PAGE_SIZE: String(some) });
      expect(Exit.isSuccess(told) && told.value.pageSize).toBe(some);
      expect(Exit.isFailure(read({ FEED_PAGE_SIZE: String(-some) }))).toBe(
        true,
      );
      expect(Exit.isFailure(read({ FEED_PATIENCE: String(some) }))).toBe(true);
    }),
  );
});
