import { MAX_WINDOW_DAYS } from "@shikanime-studio/sorties-sdk/contract";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hours, usual } from "../../testings/policy";
import {
  agendaWeek,
  firstDayOf,
  lookOf,
  openingWeek,
  WEEK,
  weekOf,
  weeksOf,
  weekWithin,
} from "./agenda";
import { overlaps } from "./planner";
import { dateRange } from "./zone";

const zones = fc.constantFrom("Europe/Paris", "Asia/Tokyo", "America/New_York");
const dates = fc
  .integer({ min: 0, max: 1500 })
  .map((day) =>
    new Date(Date.UTC(2026, 0, 1 + day)).toISOString().slice(0, 10),
  );
const windows = fc.record({
  start: dates,
  days: fc.integer({ min: 1, max: MAX_WINDOW_DAYS }),
});
const datesOf = (window: { start: string; days: number }, week: number) =>
  agendaWeek(window, week, "UTC", [], usual.page).map(({ date }) => date);

describe("agendaWeek", () => {
  it("shows the week that a day is in", async () => {
    await fc.assert(
      fc.property(windows, dates, (window, date) => {
        const shown = datesOf(window, weekOf(date, window.start));
        expect(shown).toHaveLength(WEEK);
        expect(shown).toContain(date);
      }),
    );
  });

  it("says who is free only for days that were read", async () => {
    await fc.assert(
      fc.property(
        windows,
        fc.integer({ min: -5, max: 8 }),
        zones,
        fc.boolean(),
        (window, week, timeZone, hasPeople) => {
          const read = dateRange(window.start, window.days);
          const people = hasPeople ? [{ id: "a", busy: [] }] : [];
          for (const day of agendaWeek(
            window,
            week,
            timeZone,
            people,
            usual.page,
          )) {
            expect(day.isRead).toBe(hasPeople && read.includes(day.date));
          }
        },
      ),
    );
  });
});

describe("the week in the address", () => {
  it("comes back from its first day", async () => {
    await fc.assert(
      fc.property(dates, fc.integer({ min: -200, max: 200 }), (start, week) => {
        expect(weekOf(firstDayOf(week, start), start)).toBe(week);
      }),
    );
  });

  it("is one that can be looked at, whatever the address says", async () => {
    await fc.assert(
      fc.property(
        windows,
        dates,
        dates,
        fc.boolean(),
        (window, today, asked, canChoose) => {
          const weeks = weeksOf(window, today, { ...usual.page, canChoose });
          const week = weekOf(asked, window.start);
          const shown = weekWithin(week, weeks);
          expect(shown).toBeGreaterThanOrEqual(weeks.first);
          expect(shown).toBeLessThanOrEqual(weeks.last);
          if (week >= weeks.first && week <= weeks.last) {
            expect(shown).toBe(week);
          }
        },
      ),
    );
  });
});

describe("the hours of a day", () => {
  it("are free only for who has nothing in any part of them", async () => {
    const busy = fc
      .tuple(fc.nat(7 * 24 * 60), fc.integer({ min: 1, max: 600 }))
      .map(([from, length]) => ({
        startsAt: Date.UTC(2026, 0, 1) + from * 60_000,
        endsAt: Date.UTC(2026, 0, 1) + (from + length) * 60_000,
      }));
    await fc.assert(
      fc.property(
        fc.array(fc.array(busy), { maxLength: 4 }),
        hours,
        (all, looked) => {
          const people = all.map((busy, index) => ({
            id: String(index),
            busy,
          }));
          const window = { start: "2026-01-01", days: 7 };
          for (const { hours: shown } of agendaWeek(
            window,
            0,
            "UTC",
            people,
            looked,
          )) {
            expect(shown).toHaveLength(looked.dayEnds - looked.dayStarts);
            for (const hour of shown) {
              expect(hour.endsAt - hour.startsAt).toBe(60 * 60_000);
              expect([...hour.busyIds].sort()).toEqual(
                people
                  .filter((person) =>
                    person.busy.some((each) => overlaps(each, hour)),
                  )
                  .map(({ id }) => id),
              );
            }
          }
        },
      ),
    );
  });
});

describe("the weeks to look at", () => {
  it("open on one that can be looked at, with the date when it is to come", async () => {
    await fc.assert(
      fc.property(
        windows,
        dates,
        fc.option(dates),
        (window, today, chosenOn) => {
          const week = openingWeek(window, today, chosenOn);
          const { first } = weeksOf(window, today, {
            ...usual.page,
            canChoose: true,
          });
          expect(week).toBeGreaterThanOrEqual(first);
          const shown = datesOf(window, week);
          // Something in it can still be pressed.
          expect(shown.some((date) => date >= today)).toBe(true);
          if (chosenOn !== null && chosenOn >= today) {
            expect(shown).toContain(chosenOn);
          }
        },
      ),
    );
  });

  it("are those that were read, for who only looks", async () => {
    await fc.assert(
      fc.property(windows, dates, (window, today) => {
        const { first, last } = weeksOf(window, today, {
          ...usual.page,
          canChoose: false,
        });
        const shown = Array.from({ length: last - first + 1 }, (_, index) =>
          datesOf(window, first + index),
        ).flat();
        const read = dateRange(window.start, window.days);
        expect(shown).toEqual(expect.arrayContaining(read));
        expect(shown.length - read.length).toBeLessThan(WEEK);
      }),
    );
  });
});

describe("lookOf", () => {
  it("draws the date over all else, and no past time as free", async () => {
    const intervals = fc
      .tuple(fc.nat(1000), fc.integer({ min: 1, max: 1000 }))
      .map(([startsAt, length]) => ({ startsAt, endsAt: startsAt + length }));
    await fc.assert(
      fc.property(
        intervals,
        fc.option(intervals),
        fc.nat(1000),
        fc.boolean(),
        fc.boolean(),
        (slot, chosen, now, isRead, hasCalendars) => {
          const look = lookOf(slot, {
            chosen,
            now,
            isRead,
            hasCalendars,
          });
          expect(look === "chosen").toBe(
            chosen !== null && overlaps(slot, chosen),
          );
          if (look !== "chosen" && look !== "past") {
            expect(slot.startsAt).toBeGreaterThanOrEqual(now);
            expect(look === "read").toBe(hasCalendars && isRead);
            expect(look === "unread").toBe(hasCalendars && !isRead);
          }
        },
      ),
    );
  });
});
