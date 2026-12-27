import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { dateRange, instantAt, isDate, wallTime } from "./zone";

const minute = 60_000;
const zones = fc.constantFrom(
  "Europe/Paris",
  "Asia/Tokyo",
  "America/New_York",
  "Australia/Lord_Howe",
  "Asia/Kathmandu",
  "UTC",
);
const instants = fc
  .integer({
    min: Date.parse("2024-01-01T00:00:00Z") / minute,
    max: Date.parse("2036-01-01T00:00:00Z") / minute,
  })
  .map((minutes) => minutes * minute);

describe("wall time", () => {
  it("comes back from an instant that shows the same time on the clock", async () => {
    await fc.assert(
      fc.property(instants, zones, (instant, zone) => {
        const wall = wallTime(instant, zone);
        const back = instantAt(wall, zone);
        expect(wallTime(back, zone)).toBe(wall);
        // Only the hour that happens twice in autumn can give another instant.
        expect(Math.abs(back - instant)).toBeLessThanOrEqual(60 * minute);
      }),
      { numRuns: 1000 },
    );
  });

  it("follows the change of clocks", () => {
    expect(instantAt("2026-07-01T14:00", "Europe/Paris")).toBe(
      Date.parse("2026-07-01T12:00:00Z"),
    );
    expect(instantAt("2026-01-15T14:00", "Europe/Paris")).toBe(
      Date.parse("2026-01-15T13:00:00Z"),
    );
  });
});

describe("dateRange", () => {
  it("counts days on the calendar, one after the other", async () => {
    await fc.assert(
      fc.property(instants, fc.integer({ min: 0, max: 60 }), (from, count) => {
        const start = new Date(from).toISOString().slice(0, 10);
        const days = dateRange(start, count);
        expect(days).toHaveLength(count);
        if (count > 0) expect(days[0]).toBe(start);
        expect([...new Set(days)].sort()).toEqual(days);
      }),
    );
  });
});

describe("isDate", () => {
  it("takes every day of a month, and no day after its last", async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1990, max: 2090 }),
        fc.integer({ min: 1, max: 12 }),
        fc.integer({ min: 1, max: 31 }),
        (year, month, day) => {
          const two = (value: number) => String(value).padStart(2, "0");
          const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
          expect(isDate(`${String(year)}-${two(month)}-${two(day)}`)).toBe(
            day <= last,
          );
        },
      ),
    );
  });

  it("takes nothing else", async () => {
    await fc.assert(
      fc.property(fc.string(), (text) => {
        fc.pre(!/^\d{4}-\d{2}-\d{2}$/.test(text));
        expect(isDate(text)).toBe(false);
      }),
    );
  });
});
