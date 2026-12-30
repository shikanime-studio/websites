import type { ConventionType } from "@shikanime-studio/reiya-sdk/contract";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { conventionData, conventionSummary } from "./convention-data";

const day = fc
  .date({
    min: new Date("2000-01-01"),
    max: new Date("2099-12-31"),
    noInvalidDate: true,
  })
  .map((date) => date.toISOString().slice(0, 10));
const convention: fc.Arbitrary<ConventionType> = fc.record({
  slug: fc.stringMatching(/^[a-z0-9]{1,20}$/),
  name: fc.string({ minLength: 1 }),
  description: fc.string(),
  days: fc.option(
    fc
      .tuple(day, day)
      .map(([a, b]) => (a < b ? { from: a, to: b } : { from: b, to: a })),
  ),
  place: fc.option(fc.string({ minLength: 1 })),
  timezone: fc.constant(null),
  point: fc.option(
    fc.record({
      lat: fc.integer({ min: -90, max: 90 }),
      lng: fc.integer({ min: -180, max: 180 }),
    }),
  ),
  website: fc.option(fc.webUrl()),
  booths: fc.constant([]),
  merch: fc.constant([]),
});

describe("a convention for search engines", () => {
  it("is an event only with a day and a place", async () => {
    await fc.assert(
      fc.property(convention, (given) => {
        const isKnown = given.days !== null && given.place !== null;
        expect(conventionData("https://example.com", given)).toHaveLength(
          isKnown ? 1 : 0,
        );
      }),
    );
  });

  it("never claims a rating or a price", async () => {
    await fc.assert(
      fc.property(convention, (given) => {
        for (const data of conventionData("https://example.com", given)) {
          expect(data).not.toHaveProperty("aggregateRating");
          expect(data).not.toHaveProperty("offers");
        }
      }),
    );
  });

  it("is summed up with its place, and ends with what it is", async () => {
    await fc.assert(
      fc.property(convention, (given) => {
        const text = conventionSummary(given, "en-GB");
        expect(text.endsWith(given.description)).toBe(true);
        expect(text).toContain(given.place ?? "");
      }),
    );
  });
});
