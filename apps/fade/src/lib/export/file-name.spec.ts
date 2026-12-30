import type { Naming } from "./file-name";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fileNameOf, UsualPattern } from "./file-name";

const word = fc.stringMatching(/^[\w-]{1,12}$/);
const naming: fc.Arbitrary<Naming> = fc
  .record({
    name: word,
    of: fc.integer({ min: 1, max: 2000 }),
    at: fc.double({ min: 0, max: 0.999, noNaN: true }),
    day: fc.date({
      ...{ min: new Date(2000, 0, 1), max: new Date(2099, 11, 31) },
      noInvalidDate: true,
    }),
  })
  .map(({ at, of, ...rest }) => ({
    ...{ ...rest, of, number: 1 + Math.floor(at * of) },
  }));

describe("fileNameOf", () => {
  it("is the name of the photo, unless someone wants another", async () => {
    await fc.assert(
      fc.property(naming, (one) => {
        expect(fileNameOf(UsualPattern, one)).toBe(one.name);
      }),
    );
  });

  it("has what the words stand for, and the rest as it was written", async () => {
    await fc.assert(
      fc.property(word, naming, (text, one) => {
        const name = fileNameOf(`${text}{number}_{date}`, one);
        const [, number, year, month, day] =
          /(\d+)_(\d{4})-(\d\d)-(\d\d)$/.exec(name.slice(text.length))!;
        expect(name.startsWith(text)).toBe(true);
        expect(Number(number)).toBe(one.number);
        expect(number).toHaveLength(String(one.of).length);
        expect([year, month, day].map(Number)).toEqual([
          ...[one.day.getFullYear(), one.day.getMonth() + 1],
          one.day.getDate(),
        ]);
      }),
    );
  });

  it("is another one for each photo, also where the pattern is not", async () => {
    const pattern = fc.constantFrom("cover", "{date}", "a {number}", "...");
    await fc.assert(
      fc.property(pattern, naming, fc.nat(), (text, one, at) => {
        const other = { ...one, number: 1 + (at % one.of) };
        const isSame = fileNameOf(text, one) === fileNameOf(text, other);
        expect(isSame).toBe(one.number === other.number);
      }),
    );
  });

  it("is a name that every system takes, for any pattern", async () => {
    await fc.assert(
      fc.property(fc.string({ unit: "binary" }), naming, (pattern, one) => {
        const name = fileNameOf(pattern, one);
        expect(name).not.toBe("");
        expect(name).not.toMatch(/[\\/:*?"<>|]|^[.\s]|[.\s]$/);
      }),
    );
  });
});
