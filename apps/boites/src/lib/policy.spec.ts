import { Settings } from "@shikanime-studio/std";
import { Duration, Effect, Exit } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { usualPolicy } from "../testings/stores";
import { pagePolicy, workerPolicy } from "./policy";

describe("what Boites decides", () => {
  it("holds together when it is told nothing", () => {
    const { passLasts, uploadGivenUpAfter, uploadKeptFor } = usualPolicy;
    // The page says it in days, and names no part of one.
    expect(Number.isInteger(Duration.toDays(usualPolicy.binKeptFor))).toBe(
      true,
    );
    // An upload is not given up while the pass that it came with still works.
    expect(Duration.isLessThan(passLasts, uploadGivenUpAfter)).toBe(true);
    // What arrived can be asked for again at least as long as what did not.
    expect(Duration.isLessThan(uploadGivenUpAfter, uploadKeptFor)).toBe(true);
  });

  it("is changed by a variable of the build or of the Worker", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 1000 }), (some) => {
        const page = Settings.decided({ VITE_BIN_KEPT_FOR: `${some} days` });
        expect(Effect.runSync(page(pagePolicy)).binKeptFor).toEqual(
          Duration.days(some),
        );
        const worker = Settings.decided({ CHANGES_MOST: String(some) });
        expect(Effect.runSync(worker(workerPolicy)).mostChanges).toBe(some);
        const wrong = Settings.decided({ CHANGES_MOST: String(-some) });
        expect(Exit.isFailure(Effect.runSyncExit(wrong(workerPolicy)))).toBe(
          true,
        );
      }),
    );
  });
});
