import { Day } from "@shikanime-studio/std";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MAX_WINDOW_DAYS, Place, Window } from "./contract";

const day = fc
  .date({
    min: new Date("2000-01-01"),
    max: new Date("2100-01-01"),
    noInvalidDate: true,
  })
  .map((date) => date.toISOString().slice(0, 10));

describe("the days to look for a date in", () => {
  it("are on the calendar, and as many as can be looked at", async () => {
    await fc.assert(
      fc.property(
        fc.oneof(day, fc.string()),
        fc.integer({ min: -5, max: 2 * MAX_WINDOW_DAYS }),
        fc.integer({ min: 0, max: 20 * 60 }),
        (windowStartsOn, windowDays, durationMinutes) => {
          expect(
            Schema.is(Window)({ windowStartsOn, windowDays, durationMinutes }),
          ).toBe(
            Day.isDay(windowStartsOn) &&
              windowDays >= 1 &&
              windowDays <= MAX_WINDOW_DAYS &&
              durationMinutes >= 30 &&
              durationMinutes <= 15 * 60,
          );
        },
      ),
    );
  });
});

describe("the place of a sortie", () => {
  it("is on the globe, or only a name", async () => {
    const degrees = fc.option(fc.double({ min: -400, max: 400, noNaN: true }), {
      nil: undefined,
    });
    await fc.assert(
      fc.property(degrees, degrees, (locationLat, locationLng) => {
        const place = {
          locationName: "Ueno",
          locationAddress: "",
          ...(locationLat !== undefined && { locationLat }),
          ...(locationLng !== undefined && { locationLng }),
        };
        expect(Schema.is(Place)(place)).toBe(
          Math.abs(locationLat ?? 0) <= 90 && Math.abs(locationLng ?? 0) <= 180,
        );
      }),
    );
  });
});
