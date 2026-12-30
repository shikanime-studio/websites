import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { GUESTS_OPEN, PAGE_FORMS, readPageSearch } from "./page-search";

const forms: readonly unknown[] = PAGE_FORMS;
const form = fc.constantFrom(...PAGE_FORMS);
const days = fc
  .date({
    min: new Date("1970-01-01"),
    max: new Date("9999-12-31"),
    noInvalidDate: true,
  })
  .map((date) => date.toISOString().slice(0, 10));

describe("readPageSearch", () => {
  it("reads every form and every day", async () => {
    await fc.assert(
      fc.property(form, days, (open, week) => {
        expect(readPageSearch({ open, week })).toEqual({ open, week });
      }),
    );
  });

  it("leaves out what is neither, and keeps the other", async () => {
    await fc.assert(
      fc.property(fc.anything(), form, days, (stray, open, week) => {
        fc.pre(!forms.includes(stray));
        expect(readPageSearch({ open: stray, week })).toEqual({ week });
        expect(readPageSearch({ open, week: { stray } })).toEqual({ open });
      }),
    );
  });

  it("knows no day that the calendar does not have", async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1970, max: 2100 }),
        fc.constantFrom("02-30", "04-31", "13-01", "00-10", "06-00"),
        (year, rest) => {
          expect(readPageSearch({ week: `${String(year)}-${rest}` })).toEqual(
            {},
          );
        },
      ),
    );
  });

  it("opens the guests on the way back from Accounts", () => {
    const search = Object.fromEntries(new URLSearchParams(GUESTS_OPEN));
    expect(readPageSearch(search)).toEqual({ open: "guests" });
  });
});
