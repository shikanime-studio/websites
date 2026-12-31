import { Duration } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { daysLeft } from "./days-left";

const Day = Duration.toMillis("1 day");
const moment = fc.integer({ min: 0, max: 4 * 10 ** 12 });

it("counts the days down to none, and never past that", async () => {
  await fc.assert(
    fc.asyncProperty(
      moment,
      fc.integer({ min: 1, max: 400 }),
      fc.integer({ min: -Day, max: 500 * Day }),
      async (deletedAt, days, passed) => {
        const binKeptFor = Duration.days(days);
        const leftAfter = (passed: number) =>
          daysLeft(deletedAt, { now: deletedAt + passed, binKeptFor });
        const left = leftAfter(passed);
        expect(left).toBeGreaterThanOrEqual(0);
        expect(left).toBeLessThanOrEqual(days);
        // The next day has one less, until there is none.
        if (passed >= 0) {
          expect(leftAfter(passed + Day)).toBe(Math.max(0, left - 1));
        }
        // It says that something goes today only once its time is over.
        expect(left === 0).toBe(passed >= days * Day);
      },
    ),
  );
});
