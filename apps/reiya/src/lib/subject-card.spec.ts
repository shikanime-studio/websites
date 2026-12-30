import type { ConventionType } from "@shikanime-studio/reiya-sdk/contract";
import { languages } from "@shikanime-studio/design/i18n/languages";
import { SubjectCardSchema } from "@shikanime-studio/sdk/subjects";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { conventionCard } from "./subject-card";

const isCard = Schema.is(SubjectCardSchema);
const image = fc.record({
  src: fc.oneof(fc.webUrl(), fc.string()),
  width: fc.nat(),
  height: fc.nat(),
});
const day = fc
  .date({
    min: new Date("2020-01-01"),
    max: new Date("2040-01-01"),
    noInvalidDate: true,
  })
  .map((date) => date.toISOString().slice(0, 10));

const convention: fc.Arbitrary<ConventionType> = fc.record({
  slug: fc
    .array(fc.stringMatching(/^[a-z0-9]{1,8}$/), { minLength: 1, maxLength: 5 })
    .map((words) => words.join("-")),
  name: fc.string(),
  description: fc.string(),
  days: fc.option(fc.record({ from: day, to: day })),
  place: fc.option(fc.string()),
  timezone: fc.option(fc.constantFrom("Asia/Tokyo", "Europe/Paris")),
  point: fc.option(
    fc.record({
      lat: fc.integer({ min: -90, max: 90 }),
      lng: fc.integer({ min: -180, max: 180 }),
    }),
  ),
  website: fc.constant(null),
  booths: fc.array(
    fc.record({
      id: fc.string(),
      name: fc.string(),
      avatar: image,
      itemCount: fc.nat(),
    }),
  ),
  merch: fc.array(
    fc.record({
      id: fc.string(),
      title: fc.string(),
      images: fc.array(image),
      artist: fc.record({
        name: fc.string(),
        avatar: image,
        verified: fc.boolean(),
      }),
      rating: fc.nat(5),
      reviewCount: fc.nat(),
      status: fc.constant("OPEN"),
      href: fc.webPath(),
    }),
  ),
});
const language = fc.constantFrom(...languages.map(({ code }) => code));

describe("the card of a convention", () => {
  it("is one that any app takes, whatever the rows hold", async () => {
    await fc.assert(
      fc.property(convention, language, (known, reader) => {
        const card = conventionCard(known, reader);
        expect(isCard(card)).toBe(true);
        expect(card).toMatchObject({
          title: known.name,
          path: `/events/${known.slug}`,
          days: known.days,
          place: known.place,
          timezone: known.timezone,
          point: known.point,
        });
      }),
    );
  });

  it("says how much each booth brings, and what is not known yet", async () => {
    await fc.assert(
      fc.property(convention, language, (known, reader) => {
        const { facts, notes, pictures } = conventionCard(known, reader);
        for (const [at, { label, value }] of facts.entries()) {
          expect(label).toBe(known.booths[at]?.name);
          expect(value.replaceAll(/\D/g, "")).toBe(
            String(known.booths[at]?.itemCount),
          );
        }
        expect(notes).toHaveLength(
          Number(known.days === null) + Number(known.booths.length === 0),
        );
        expect(pictures === null).toBe(known.merch.length === 0);
      }),
    );
  });
});
