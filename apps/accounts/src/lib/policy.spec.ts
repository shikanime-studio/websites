import { Settings } from "@shikanime-studio/std";
import { Config, Duration, Effect, Exit } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  creditPolicy,
  emailPolicy,
  newsPolicy,
  pagePolicy,
  peoplePolicy,
  programPolicy,
  pushPolicy,
  tokenPolicy,
} from "./policy";

const all = Config.all({
  creditPolicy,
  emailPolicy,
  newsPolicy,
  pagePolicy,
  peoplePolicy,
  programPolicy,
  pushPolicy,
  tokenPolicy,
});
const read = (told: object) => Effect.runSyncExit(Settings.decided(told)(all));

describe("what Accounts decides", () => {
  it("holds together when it is told nothing", () => {
    const usual = Effect.runSync(Settings.decided({})(all));
    // A push service refuses a header that holds for more than a day.
    expect(
      Duration.isLessThanOrEqualTo(
        usual.pushPolicy.headerHoldsFor,
        Duration.days(1),
      ),
    ).toBe(true);
    // What Accounts signs for a call outlives the call.
    expect(
      Duration.isGreaterThan(
        usual.tokenPolicy.usageHoldsFor,
        usual.tokenPolicy.usagePatience,
      ),
    ).toBe(true);
    // An answer is kept at least for as long as it is new.
    expect(
      Duration.isGreaterThan(
        usual.pagePolicy.answersKeptFor,
        usual.pagePolicy.answersNewFor,
      ),
    ).toBe(true);
  });

  it("is changed by a variable, and by nothing that makes no sense", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 1000 }), (some) => {
        const told = read({ NEWS_KEPT_FOR: `${some} days` });
        expect(Exit.isSuccess(told) && told.value.newsPolicy.keptFor).toEqual(
          Duration.days(some),
        );
        for (const wrong of [
          { NEWS_KEPT_FOR: String(some) },
          { NEWS_EMAILS_MOST: String(-some) },
          { VITE_NEARLY_FULL: String(1 + some) },
        ]) {
          expect(Exit.isFailure(read(wrong))).toBe(true);
        }
      }),
    );
  });
});
