import { languages } from "@shikanime-studio/design/i18n/languages";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { change, day } from "../testings/changes";
import { byDay, dayIn } from "./change";

const changes = fc.array(change, { maxLength: 12 });
const language = fc.constantFrom(...languages.map(({ code }) => code));

describe("the changes of an app", () => {
  it("are all told once, under their own day", async () => {
    await fc.assert(
      fc.property(changes, (all) => {
        const days = byDay(all);
        for (const { day, changes } of days) {
          expect(changes).toEqual(all.filter(({ doneOn }) => doneOn === day));
          expect(changes).not.toEqual([]);
        }
        expect(days.flatMap(({ changes }) => changes)).toHaveLength(all.length);
      }),
    );
  });

  it("begin with the newest day", async () => {
    await fc.assert(
      fc.property(changes, (all) => {
        const days = byDay(all).map(({ day }) => day);
        expect(days).toEqual([...new Set(days)].sort().reverse());
      }),
    );
  });

  it("have a day with its own number and year, in any language", async () => {
    await fc.assert(
      fc.property(day, language, (one, code) => {
        const numbers = dayIn(one, code).match(/\d+/g)?.map(Number);
        const [year, , date] = one.split("-").map(Number);
        expect(numbers).toContain(year);
        expect(numbers).toContain(date);
      }),
    );
  });
});
