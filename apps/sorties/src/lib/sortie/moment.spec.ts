import type { SortieStatus } from "./sortie";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { instantAt, wallTime } from "../planner/zone";
import { momentOf } from "./moment";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const zones = fc.constantFrom(...Intl.supportedValuesOf("timeZone"), "UTC");
const instants = fc
  .integer({
    min: Date.UTC(2024, 0, 1) / MINUTE,
    max: Date.UTC(2036, 0, 1) / MINUTE,
  })
  .map((minutes) => minutes * MINUTE);
const planned = fc.record({
  status: fc.constantFrom<SortieStatus>("requested", "accepted", "scheduled"),
  timezone: zones,
  durationMinutes: fc.integer({ min: 15, max: 24 * 60 }),
});

describe("the moment of a sortie", () => {
  it("is its day from midnight there until it is over", async () => {
    await fc.assert(
      fc.property(planned, instants, (rest, at) => {
        const startsLocal = wallTime(at, rest.timezone);
        const sortie = { ...rest, startsLocal };
        const starts = instantAt(startsLocal, rest.timezone);
        const midnight = instantAt(
          `${startsLocal.slice(0, 10)}T00:00`,
          rest.timezone,
        );
        const ends = starts + rest.durationMinutes * MINUTE;
        expect(momentOf(sortie, midnight - 1)).toBe("before");
        expect(momentOf(sortie, midnight)).toBe("day");
        expect(momentOf(sortie, starts)).toBe("day");
        expect(momentOf(sortie, ends - 1)).toBe("day");
        // A clock that is put back makes a day an hour longer.
        expect(momentOf(sortie, ends + DAY + 60 * MINUTE)).toBe("after");
      }),
    );
  });

  it("lasts the whole day when there is no hour", async () => {
    await fc.assert(
      fc.property(planned, instants, (rest, at) => {
        const now = wallTime(at, rest.timezone).slice(0, 10);
        const sortie = { ...rest, startsLocal: now };
        expect(momentOf(sortie, at)).toBe("day");
        expect(momentOf(sortie, at + 2 * DAY)).toBe("after");
        expect(momentOf(sortie, at - 2 * DAY)).toBe("before");
      }),
    );
  });

  it("only goes forward, and comes back when the date is moved", async () => {
    const order = ["before", "day", "after"];
    await fc.assert(
      fc.property(planned, instants, instants, (rest, a, b) => {
        const at = (now: number, date: number) =>
          order.indexOf(
            momentOf(
              { ...rest, startsLocal: wallTime(date, rest.timezone) },
              now,
            ),
          );
        const [early, late] = [Math.min(a, b), Math.max(a, b)];
        expect(at(early, a)).toBeLessThanOrEqual(at(late, a));
        expect(at(a, late + 3 * DAY)).toBe(0);
      }),
    );
  });

  it("is before it without a date", async () => {
    await fc.assert(
      fc.property(planned, instants, (rest, now) => {
        expect(momentOf({ ...rest, startsLocal: null }, now)).toBe("before");
      }),
    );
  });
});
