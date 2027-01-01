import { Settings } from "@shikanime-studio/std";
import { LifetimesInDays } from "@shikanime-studio/transfert-sdk/details";
import { Duration, Effect, Exit } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { allowedPolicy, pagePolicy, requestPolicy } from "./policy";

const told = (told: object) =>
  Effect.runSyncExit(Settings.decided(told)(requestPolicy));

it("holds together when Transfert is told nothing", () => {
  const usual = Effect.runSync(Settings.decided({})(pagePolicy));
  const longestLink = Duration.days(Math.max(...LifetimesInDays));
  // The other app can ask for as long as the link works.
  expect(Duration.isGreaterThan(usual.outcomeFor, longestLink)).toBe(true);
  const allowed = Effect.runSyncExit(Settings.decided({})(allowedPolicy));
  expect(Exit.isSuccess(allowed)).toBe(true);
});

it("keeps files for as many days as a link can have, and no others", async () => {
  await fc.assert(
    fc.property(fc.integer({ min: -5, max: 40 }), (days) => {
      const known = LifetimesInDays.find((one) => one === days);
      const policy = told({ RECEIVED_KEPT_DAYS: String(days) });
      expect(Exit.isSuccess(policy)).toBe(known !== undefined);
      if (Exit.isSuccess(policy)) expect(policy.value.keptInDays).toBe(known);
    }),
  );
});
