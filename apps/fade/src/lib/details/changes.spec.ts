import { NoDetails } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  changeKeywords,
  changeTakenAt,
  keywordsIn,
  textOfKeywords,
} from "./changes";

const words = fc.uniqueArray(
  fc.string({
    unit: fc.constantFrom(..."abc 夢 "),
    minLength: 1,
    maxLength: 4,
  }),
  { maxLength: 6, selector: (word) => word.trim() },
);
const keywords = words.map((all) => keywordsIn(textOfKeywords(all)));

describe("changeKeywords", () => {
  it("gives the photo on screen what was typed", async () => {
    await fc.assert(
      fc.property(keywords, keywords, (before, typed) => {
        const change = changeKeywords(before, textOfKeywords(typed));
        const after = change({ ...NoDetails, keywords: before }).keywords!;
        expect([...after].sort()).toEqual([...typed].sort());
      }),
    );
  });

  it("leaves the keywords that only another photo has", async () => {
    await fc.assert(
      fc.property(keywords, keywords, keywords, (before, typed, other) => {
        const change = changeKeywords(before, textOfKeywords(typed));
        const after = change({ ...NoDetails, keywords: other }).keywords!;
        for (const word of other) {
          const isTakenOut = before.includes(word) && !typed.includes(word);
          expect(after.includes(word)).toBe(!isTakenOut);
        }
      }),
    );
  });

  it("keeps one with a comma whole", () => {
    const now = { ...NoDetails, keywords: ["Paris, France"] };
    const change = changeKeywords(now.keywords, "Paris, France, night");
    expect(change(now).keywords).toEqual(["Paris, France", "night"]);
  });
});

const moment = fc
  .date({
    min: new Date("1990-01-01T00:00:00Z"),
    max: new Date("2090-01-01T00:00:00Z"),
    noInvalidDate: true,
  })
  .map((date) => date.toISOString().slice(0, 19));
const millis = (text: string) => Date.parse(`${text}Z`);

describe("changeTakenAt", () => {
  it("moves each photo by as much as the one on screen", async () => {
    await fc.assert(
      fc.property(moment, moment, moment, (before, typed, other) => {
        const change = changeTakenAt(before, typed)!;
        const at = (takenAt: string) =>
          change({ ...NoDetails, takenAt }).takenAt!;
        expect(at(before)).toBe(typed);
        expect(at("")).toBe(typed);
        expect(millis(at(other)) - millis(other)).toBe(
          millis(typed) - millis(before),
        );
      }),
    );
  });

  it("changes nothing for half a time", () => {
    expect(changeTakenAt("2026-01-01T10:00:00", "")).toBeNull();
  });

  it("knows a time without seconds, for a photo that had none", async () => {
    await fc.assert(
      fc.property(moment, (typed) => {
        const change = changeTakenAt("", typed.slice(0, 16))!;
        expect(change(NoDetails).takenAt).toBe(`${typed.slice(0, 16)}:00`);
      }),
    );
  });
});
