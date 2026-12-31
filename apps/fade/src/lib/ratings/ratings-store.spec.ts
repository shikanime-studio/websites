import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Flags, StarCounts } from "./ratings";
import { readRatings } from "./ratings-store";

/** Only what was rated in Fade is kept, which can be one of the two. */
const kept = fc.record(
  {
    key: fc.string(),
    stars: fc.constantFrom(...StarCounts),
    flag: fc.constantFrom(...Flags),
    goesTo: fc.constant("file"),
  },
  { requiredKeys: ["key"] },
);

/** Any other value, which has no name of a photo in it. */
const other = fc
  .anything()
  .filter(
    (value) =>
      typeof value !== "object" ||
      value === null ||
      !("key" in value) ||
      typeof value.key !== "string",
  );

describe("ratings that were kept", () => {
  it("are read back, whatever else is among them", async () => {
    const one = fc.oneof(
      kept.map((value) => ({ value, known: value })),
      other.map((value) => ({ value, known: null })),
      fc.tuple(kept, fc.integer({ min: 6 })).map(([value, stars]) => ({
        value: { ...value, stars },
        known: null,
      })),
    );
    await fc.assert(
      fc.property(fc.array(one), (all) => {
        const read = readRatings(all.map(({ value }) => value));
        const expected = new Map(
          all.flatMap(({ known }) => {
            if (!known) return [];
            const { key, goesTo: _, ...rating } = known;
            return [[key, rating] as const];
          }),
        );
        expect(read.ratings).toEqual(expected);
        const waiting = all.flatMap(({ known }) =>
          known?.goesTo ? [known.key] : [],
        );
        expect(read.waiting).toEqual(new Set(waiting));
      }),
    );
  });

  it("are none when it is no list", async () => {
    await fc.assert(
      fc.property(
        fc.anything().filter((value) => !Array.isArray(value)),
        (value) => {
          expect(readRatings(value).ratings.size).toBe(0);
        },
      ),
    );
  });
});
