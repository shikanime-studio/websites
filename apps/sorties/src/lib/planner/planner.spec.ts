import type { PersonBusy } from "./planner";
import { Duration } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hours } from "../../testings/policy";
import {
  buildDays,
  chosenInterval,
  clashes,
  clockAt,
  findOpenings,
  firstWindow,
  isInWindow,
  overlaps,
  windowSpan,
} from "./planner";
import { wallTime } from "./zone";

const minute = 60_000;
const zones = fc.constantFrom("Europe/Paris", "Asia/Tokyo", "America/New_York");
const starts = fc
  .integer({ min: 0, max: 700 })
  .map((day) =>
    new Date(Date.UTC(2026, 0, 1 + day)).toISOString().slice(0, 10),
  );

/** A window of days, and people who are busy at times in and around it. */
const plans = fc
  .record({
    start: starts,
    days: fc.integer({ min: 1, max: 9 }),
    hours,
    timeZone: zones,
    durationMinutes: fc.constantFrom(60, 120, 180, 240),
  })
  .chain((plan) => {
    const span = windowSpan(plan.start, plan.days, plan.timeZone);
    const interval = fc
      .tuple(
        fc.integer({
          min: span.startsAt / minute - 300,
          max: span.endsAt / minute,
        }),
        fc.integer({ min: 1, max: 900 }),
      )
      .map(([from, length]) => ({
        startsAt: from * minute,
        endsAt: (from + length) * minute,
      }));
    return fc.record({
      plan: fc.constant(plan),
      people: fc
        .array(fc.array(interval, { maxLength: 8 }), { maxLength: 5 })
        .map((all): PersonBusy[] =>
          all.map((busy, index) => ({ id: String(index), busy })),
        ),
      notBefore: fc.integer({ min: span.startsAt, max: span.endsAt }),
    });
  });

describe("findOpenings", () => {
  it("never offers a time that someone does not have", async () => {
    await fc.assert(
      fc.property(plans, ({ plan, people, notBefore }) => {
        const days = buildDays({ ...plan, people });
        for (const opening of findOpenings({
          days,
          people,
          durationMinutes: plan.durationMinutes,
          notBefore,
        })) {
          expect(opening.endsAt - opening.startsAt).toBe(
            plan.durationMinutes * minute,
          );
          expect(opening.freeUntil).toBeGreaterThanOrEqual(opening.endsAt);
          expect(opening.startsAt).toBeGreaterThanOrEqual(notBefore);
          const free = {
            startsAt: opening.startsAt,
            endsAt: opening.freeUntil,
          };
          for (const person of people) {
            expect(person.busy.some((busy) => overlaps(busy, free))).toBe(
              false,
            );
          }
          expect(
            isInWindow(opening.startsAt, plan.start, plan.days, plan.timeZone),
          ).toBe(true);
          const from = wallTime(opening.startsAt, plan.timeZone).slice(11);
          const until = wallTime(opening.freeUntil, plan.timeZone).slice(11);
          expect(from >= clockAt(plan.hours.dayStarts)).toBe(true);
          expect(until <= clockAt(plan.hours.dayEnds)).toBe(true);
        }
      }),
    );
  });

  it("misses no time that everyone has", async () => {
    await fc.assert(
      fc.property(plans, ({ plan, people, notBefore }) => {
        fc.pre(people.length > 0);
        const days = buildDays({ ...plan, people });
        const length = plan.durationMinutes * minute;
        const openings = findOpenings({
          days,
          people,
          durationMinutes: plan.durationMinutes,
          notBefore,
        });
        for (const day of days) {
          const closes = day.slots.at(-1)?.endsAt ?? 0;
          for (const { startsAt } of day.slots) {
            const sortie = { startsAt, endsAt: startsAt + length };
            const works =
              startsAt >= notBefore &&
              sortie.endsAt <= closes &&
              !people.some((person) =>
                person.busy.some((busy) => overlaps(busy, sortie)),
              );
            const offered = openings.some(
              (opening) =>
                opening.startsAt <= startsAt &&
                sortie.endsAt <= opening.freeUntil,
            );
            expect(offered).toBe(works);
          }
        }
      }),
    );
  });

  it("offers nothing when no calendar was read", async () => {
    await fc.assert(
      fc.property(plans, ({ plan }) => {
        const days = buildDays({ ...plan, people: [] });
        expect(
          findOpenings({ days, people: [], durationMinutes: 60, notBefore: 0 }),
        ).toEqual([]);
      }),
    );
  });
});

describe("clashes", () => {
  const cases = fc.record({
    from: fc.integer({ min: 0, max: 100 }),
    length: fc.integer({ min: 1, max: 20 }),
    chosenAt: fc.integer({ min: 0, max: 10 }),
    hasEvent: fc.boolean(),
    busy: fc.array(
      fc
        .tuple(
          fc.integer({ min: 0, max: 100 }),
          fc.integer({ min: 1, max: 40 }),
          fc.integer({ min: 0, max: 20 }),
        )
        .map(([startsAt, length, firstSeenAt]) => ({
          startsAt,
          endsAt: startsAt + length,
          firstSeenAt,
        })),
    ),
  });

  it("are new, and in the way", async () => {
    await fc.assert(
      fc.property(cases, ({ from, length, ...rest }) => {
        const sortie = { startsAt: from, endsAt: from + length };
        for (const clash of clashes({ sortie, ...rest })) {
          expect(clash.firstSeenAt).toBeGreaterThan(rest.chosenAt);
          expect(overlaps(clash, sortie)).toBe(true);
        }
      }),
    );
  });

  it("never include the event of the sortie itself", async () => {
    await fc.assert(
      fc.property(cases, ({ from, length, ...rest }) => {
        const sortie = { startsAt: from, endsAt: from + length };
        const event = { ...sortie, firstSeenAt: rest.chosenAt + 1 };
        const found = clashes({
          sortie,
          chosenAt: rest.chosenAt,
          hasEvent: true,
          busy: [...rest.busy, event],
        });
        expect(found).not.toContain(event);
      }),
    );
  });
});

describe("firstWindow", () => {
  it("starts after today is over at the place of the sortie", async () => {
    await fc.assert(
      fc.property(
        starts,
        zones,
        fc.integer({ min: 1, max: 28 }),
        fc.integer({ min: 1, max: 600 }),
        (day, timeZone, usualDays, minutes) => {
          const now = Date.parse(day);
          const { windowStartsOn, windowDays, durationMinutes } = firstWindow(
            timeZone,
            { now, usualDays, usualLength: Duration.minutes(minutes) },
          );
          expect({ windowDays, durationMinutes }).toEqual({
            windowDays: usualDays,
            durationMinutes: minutes,
          });
          expect(windowStartsOn > wallTime(now, timeZone).slice(0, 10)).toBe(
            true,
          );
        },
      ),
    );
  });
});

describe("chosenInterval", () => {
  it("lasts as long as the sortie, from the time on the clock there", async () => {
    await fc.assert(
      fc.property(
        starts,
        fc.integer({ min: 5, max: 23 }),
        zones,
        fc.integer({ min: 1, max: 600 }),
        (day, hour, timezone, durationMinutes) => {
          const startsLocal = `${day}T${String(hour).padStart(2, "0")}:00`;
          const chosen = chosenInterval({
            startsLocal,
            timezone,
            durationMinutes,
          });
          expect(chosen).not.toBeNull();
          if (!chosen) return;
          expect(wallTime(chosen.startsAt, timezone)).toBe(startsLocal);
          expect(chosen.endsAt - chosen.startsAt).toBe(
            durationMinutes * minute,
          );
        },
      ),
    );
  });

  it("is not there without a time", async () => {
    await fc.assert(
      fc.property(fc.option(starts), zones, (startsLocal, timezone) => {
        expect(
          chosenInterval({ startsLocal, timezone, durationMinutes: 60 }),
        ).toBeNull();
      }),
    );
  });
});
