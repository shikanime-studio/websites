import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { shootDay, shootName } from "./shoot-name";

const time = fc.integer({
  min: Date.UTC(1990, 0, 1),
  max: Date.UTC(2090, 0, 1),
});
const files = fc.array(fc.record({ lastModified: time }));

describe("shootDay", () => {
  it("is that of the first photo, in any order, and never later than now", async () => {
    await fc.assert(
      fc.property(files, time, (taken, now) => {
        const day = shootDay(taken, now).getTime();
        const times = [now, ...taken.map(({ lastModified }) => lastModified)];
        expect(times).toContain(day);
        expect(times.every((one) => day <= one)).toBe(true);
        expect(shootDay([...taken].reverse(), now).getTime()).toBe(day);
      }),
    );
  });
});

describe("shootName", () => {
  it("says the year and the day in every language", async () => {
    await fc.assert(
      fc.property(time, fc.constantFrom("en", "fr", "ja"), (at, tag) => {
        const day = new Date(at);
        const name = shootName(day, tag);
        expect(name).toContain(String(day.getFullYear()));
        expect(name).toContain(String(day.getDate()));
      }),
    );
  });
});
