import * as fc from "fast-check";
import { expect, it } from "vitest";
import { DaysInBin, daysLeft } from "./days-left";

const Day = 24 * 60 * 60 * 1000;
const moment = fc.integer({ min: 0, max: 4 * 10 ** 12 });

it("counts the days down to none, and never past that", async () => {
  await fc.assert(
    fc.asyncProperty(
      moment,
      fc.integer({ min: -Day, max: 60 * Day }),
      async (deletedAt, passed) => {
        const left = daysLeft(deletedAt, deletedAt + passed);
        expect(left).toBeGreaterThanOrEqual(0);
        expect(left).toBeLessThanOrEqual(DaysInBin);
        // The next day has one less, until there is none.
        if (passed >= 0) {
          const next = daysLeft(deletedAt, deletedAt + passed + Day);
          expect(next).toBe(Math.max(0, left - 1));
        }
        // It says that something goes today only once its time is over.
        expect(left === 0).toBe(passed >= DaysInBin * Day);
      },
    ),
  );
});
