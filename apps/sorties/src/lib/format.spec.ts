import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  formatDay,
  formatDuration,
  formatInterval,
  formatShootDate,
  formatTime,
  formatTimestamp,
} from "./format";

describe("formatShootDate", () => {
  it("formats an all-day shoot without inventing a time", () => {
    const label = formatShootDate("2026-05-04", "en");

    expect(label).toContain("4");
    expect(label).toContain("May");
    expect(label).not.toMatch(/\d{1,2}:\d{2}/);
  });

  it("keeps the time of a timed shoot", () => {
    expect(formatShootDate("2026-05-04T14:30", "en")).toContain("14:30");
  });

  it("uses the requested locale", () => {
    expect(formatShootDate("2026-05-04", "fr")).toMatch(/mai/i);
  });

  it("returns the raw value when the date is invalid", () => {
    expect(formatShootDate("not-a-date", "en")).toBe("not-a-date");
  });
});

describe("formatTimestamp", () => {
  it("formats epoch milliseconds for the locale", () => {
    const label = formatTimestamp(Date.UTC(2026, 4, 4, 12, 0), "en");

    expect(label).toContain("May");
    expect(label).toContain("4");
  });
});

describe("the hours of a sortie", () => {
  const startsAt = Date.parse("2026-06-03T12:30:00Z");

  it("are those of the place, wherever the reader is", () => {
    const interval = { startsAt, endsAt: startsAt + 2 * 3_600_000 };
    expect(formatInterval(interval, "Europe/Paris", "en")).toMatch(
      /Wed.*3 Jun.*14:30.16:30/,
    );
    expect(formatTime(startsAt, "Asia/Tokyo", "en")).toBe("21:30");
  });
});

describe("formatDay", () => {
  it("shows the day that was written, in every language", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 20_000 }),
        fc.constantFrom("en", "fr", "ja"),
        (days, locale) => {
          const date = new Date(days * 86_400_000).toISOString().slice(0, 10);
          expect(formatDay(date, locale, { day: "numeric" })).toMatch(
            new RegExp(`^${String(Number(date.slice(8)))}\\D*$`),
          );
        },
      ),
    );
  });
});

describe("formatDuration", () => {
  it("adds up to the minutes it was given", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 24 * 60 }), (minutes) => {
        const text = formatDuration(minutes, "en");
        const hours = Number(/(\d+) hr/.exec(text)?.[1] ?? 0);
        const rest = Number(/(\d+) min/.exec(text)?.[1] ?? 0);
        expect(hours * 60 + rest).toBe(minutes);
      }),
    );
  });
});
