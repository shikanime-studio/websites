import { Option, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as Day from "./day";

const moment = fc
  .date({
    min: new Date("0001-01-01T00:00:00Z"),
    max: new Date("9999-12-31T23:59:59Z"),
    noInvalidDate: true,
  })
  .map((date) => date.toISOString());

describe("isDay", () => {
  it("takes every day of a month, and no day after its last", async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1990, max: 2090 }),
        fc.integer({ min: 1, max: 12 }),
        fc.integer({ min: 1, max: 31 }),
        (year, month, day) => {
          const two = (value: number) => String(value).padStart(2, "0");
          const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
          expect(Day.isDay(`${String(year)}-${two(month)}-${two(day)}`)).toBe(
            day <= last,
          );
        },
      ),
    );
  });

  it("takes nothing else, and neither does its schema", async () => {
    await fc.assert(
      fc.property(fc.oneof(fc.string(), moment), (text) => {
        fc.pre(!/^\d{4}-\d{2}-\d{2}$/.test(text));
        expect(Day.isDay(text)).toBe(false);
        expect(Schema.is(Day.Text)(text)).toBe(false);
      }),
    );
  });
});

describe("ofMoment", () => {
  it("gives a day that is on the calendar", async () => {
    await fc.assert(
      fc.property(moment, (text) => {
        const day = Option.getOrThrow(Day.ofMoment(text));
        expect(day).toBe(text.slice(0, 10));
        expect(Schema.is(Day.Text)(day)).toBe(true);
      }),
    );
  });

  it("never throws, whatever a row holds", async () => {
    await fc.assert(
      fc.property(fc.string(), (text) => {
        expect(
          Option.exists(Day.ofMoment(text), (day) => !Day.isDay(day)),
        ).toBe(false);
      }),
    );
  });
});
