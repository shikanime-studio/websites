import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  formatDay,
  formatDuration,
  formatInterval,
  formatSortieDate,
  formatTime,
  formatTimestamp,
} from "./format";
import { wallTime } from "./planner/zone";

const Minute = 60_000;
const locales = fc.constantFrom("en", "fr", "ja");
const zones = fc.constantFrom(...Intl.supportedValuesOf("timeZone"), "UTC");
const instants = fc
  .integer({
    min: Date.UTC(2024, 0, 1) / Minute,
    max: Date.UTC(2036, 0, 1) / Minute,
  })
  .map((minutes) => minutes * Minute);
const walls = instants.map((instant) =>
  new Date(instant).toISOString().slice(0, 16),
);
/** Times that the clocks of the reader skip, as they do once every spring. */
const skipped = fc
  .record({
    year: fc.integer({ min: 2024, max: 2036 }),
    minute: fc.integer({ min: 0, max: 59 }),
    place: fc.constantFrom(
      { here: "Europe/London", hour: 1 },
      { here: "Europe/Paris", hour: 2 },
      { here: "Europe/Athens", hour: 3 },
    ),
  })
  .map(({ year, minute, place: { here, hour } }) => {
    const last = new Date(Date.UTC(year, 2, 31));
    const sunday = Date.UTC(year, 2, 31 - last.getUTCDay(), hour, minute);
    return { here, wall: new Date(sunday).toISOString().slice(0, 16) };
  });
const reads = fc.oneof(fc.record({ here: zones, wall: walls }), skipped);
const styles = fc.constantFrom("short", "long");

/** The numbers in a text, whatever the language puts around them. */
const numbersIn = (text: string) => (text.match(/\d+/g) ?? []).map(Number);
/** The times in a text, as "HH:mm". Japanese has another sign than a colon. */
const timesIn = (text: string) =>
  Array.from(
    text.matchAll(/(\d{1,2})[:時](\d{2})/g),
    ([, hour = "", minute = ""]) => `${hour.padStart(2, "0")}:${minute}`,
  );

afterEach(() => vi.unstubAllEnvs());

describe("formatSortieDate", () => {
  it("shows the day and the time that were written, wherever it is read", async () => {
    await fc.assert(
      fc.property(reads, locales, styles, ({ wall, here }, locale, style) => {
        vi.stubEnv("TZ", here);
        const [date = "", time = ""] = wall.split("T");
        const timed = formatSortieDate(wall, locale, style);
        expect(timesIn(timed)).toEqual([time]);
        const whole = formatSortieDate(date, locale, style);
        expect(timesIn(whole)).toEqual([]);
        for (const text of [timed, whole]) {
          expect(numbersIn(text)).toContain(Number(date.slice(8)));
        }
      }),
    );
  });

  it("names the month as the reader does", async () => {
    await fc.assert(
      fc.property(walls, locales, (wall, locale) => {
        const month = formatDay(wall.slice(0, 10), locale, { month: "long" });
        expect(formatSortieDate(wall, locale, "long")).toContain(month);
      }),
    );
  });

  it("leaves what is no date as it is", async () => {
    await fc.assert(
      fc.property(fc.stringMatching(/^[a-z -]*$/), locales, (text, locale) => {
        expect(formatSortieDate(text, locale)).toBe(text);
      }),
    );
  });
});

describe("formatTimestamp", () => {
  it("is the day and the minute on the clock of the reader", async () => {
    await fc.assert(
      fc.property(instants, zones, (instant, here) => {
        vi.stubEnv("TZ", here);
        const wall = wallTime(instant, here);
        const numbers = numbersIn(formatTimestamp(instant, "fr"));
        expect(numbers).toEqual([
          Number(wall.slice(8, 10)),
          Number(wall.slice(11, 13)),
          Number(wall.slice(14)),
        ]);
      }),
    );
  });
});

describe("the hours of a sortie", () => {
  it("are those of the place, wherever the reader is", async () => {
    await fc.assert(
      fc.property(
        instants,
        fc.integer({ min: 1, max: 12 * 60 }),
        zones,
        zones,
        locales,
        (startsAt, minutes, place, here, locale) => {
          vi.stubEnv("TZ", here);
          const endsAt = startsAt + minutes * Minute;
          const [from, to] = [startsAt, endsAt].map((instant) =>
            wallTime(instant, place).slice(11),
          );
          expect(formatTime(startsAt, place, locale)).toBe(from);
          const text = formatInterval({ startsAt, endsAt }, place, locale);
          // One time is enough when the clocks go back to where they were.
          expect(new Set(timesIn(text))).toEqual(new Set([from, to]));
        },
      ),
    );
  });
});

describe("formatDay", () => {
  it("shows the day that was written, in every language", async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 20_000 }),
        locales,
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
  it("adds up to the minutes it was given", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 24 * 60 }), (minutes) => {
        const text = formatDuration(minutes, "en");
        const hours = Number(/(\d+) hr/.exec(text)?.[1] ?? 0);
        const rest = Number(/(\d+) min/.exec(text)?.[1] ?? 0);
        expect(hours * 60 + rest).toBe(minutes);
      }),
    );
  });
});
