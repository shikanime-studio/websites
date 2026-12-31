import { Settings } from "@shikanime-studio/std";
import { Duration, Effect, Exit } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ticketPolicy } from "./policy";

const read = (env: object) =>
  Effect.runSyncExit(Settings.decided(env)(ticketPolicy));

describe("what Support decides", () => {
  it("holds together when the Worker is told nothing", () => {
    const policy = Effect.runSync(Settings.decided({})(ticketPolicy));
    // Else a ticket would be erased while it still counts.
    expect(Duration.isLessThan(policy.countedOver, policy.keptFor)).toBe(true);
    // Who opens a ticket can write in it.
    expect(policy.mostWritten).toBeGreaterThan(1);
  });

  it("is changed by a variable, and by nothing that makes no sense", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 1000 }), (some) => {
        const told = read({
          TICKETS_OPENED_MOST: String(some),
          TICKET_KEPT_FOR: `${some} days`,
        });
        expect(Exit.isSuccess(told) && told.value).toMatchObject({
          mostOpened: some,
          keptFor: Duration.days(some),
        });
        for (const env of [
          { TICKETS_OPENED_MOST: -some },
          { TICKETS_SHOWN_MOST: 0 },
          { TICKET_KEPT_FOR: String(some) },
        ]) {
          expect(Exit.isFailure(read(env))).toBe(true);
        }
      }),
    );
  });
});
