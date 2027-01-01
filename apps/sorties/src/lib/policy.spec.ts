import { Settings } from "@shikanime-studio/std";
import { Duration, Effect, Exit } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { usual } from "../testings/policy";
import { pagePolicy, placesPolicy } from "./policy";

const read = (told: object) =>
  Effect.runSyncExit(Settings.decided(told)(pagePolicy));

it("holds together when Sorties is told nothing", () => {
  expect(usual.page.dayStarts).toBeLessThan(usual.page.dayEnds);
  expect(
    Exit.isSuccess(Effect.runSyncExit(Settings.decided({})(placesPolicy))),
  ).toBe(true);
});

it("is changed by a variable, and by nothing that makes no sense", async () => {
  await fc.assert(
    fc.property(fc.integer({ min: 1, max: 60 }), fc.string(), (some, zone) => {
      const told = read({ VITE_USUAL_LENGTH: `${some} minutes` });
      expect(Exit.isSuccess(told) && told.value.usualLength).toEqual(
        Duration.minutes(some),
      );
      const slot = read({ VITE_SLOT_MINUTES: String(some) });
      expect(Exit.isSuccess(slot)).toBe([10, 15, 20, 30, 60].includes(some));
      const hour = read({ VITE_DAY_STARTS: String(some) });
      expect(Exit.isSuccess(hour)).toBe(some >= 4 && some <= 23);
      fc.pre(zone.trim() !== "" && !/^[A-Z][A-Za-z_/]+$/.test(zone));
      expect(Exit.isFailure(read({ VITE_STUDIO_ZONE: zone }))).toBe(true);
    }),
  );
});
