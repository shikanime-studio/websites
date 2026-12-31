import type { Subject, SubjectCard } from "@shikanime-studio/sdk/subjects";
import { MostFacts, MostPictures } from "@shikanime-studio/sdk/subjects";
import { MAX_WINDOW_DAYS } from "@shikanime-studio/sorties-sdk/contract";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { usual } from "../../testings/policy";
import { EMPTY_SORTIE, SortieDraftSchema } from "../draft";
import { NewSortie, read } from "../inputs";
import { dateRange } from "../planner/zone";
import { readDraft } from "../sortie/request";
import { daysLeft, draftFor, isOver } from "./subject";

const subject: fc.Arbitrary<Subject> = fc.record({
  app: fc.constant("reiya"),
  key: fc.uuid(),
});

const day = fc
  .date({
    min: new Date("2020-01-01"),
    max: new Date("2040-01-01"),
    noInvalidDate: true,
  })
  .map((date) => date.toISOString().slice(0, 10));

const days = fc
  .tuple(day, fc.integer({ min: 1, max: 60 }))
  .map(([from, count]) => ({
    from,
    to: dateRange(from, count).at(-1) ?? from,
  }));

const card: fc.Arbitrary<SubjectCard> = fc.record({
  kind: fc.string(),
  title: fc.stringMatching(/^[A-Z][a-z ]{0,150}[a-z]$/),
  path: fc.uuid().map((key) => `/events/${key}`),
  days: fc.option(days),
  place: fc.option(fc.stringMatching(/^[A-Z][a-z]{1,40}$/)),
  timezone: fc.option(fc.constantFrom("Asia/Tokyo", "America/Los_Angeles")),
  point: fc.option(
    fc.record({
      lat: fc.integer({ min: -90, max: 90 }),
      lng: fc.integer({ min: -180, max: 180 }),
    }),
  ),
  notes: fc.array(fc.string()),
  facts: fc.array(fc.record({ label: fc.string(), value: fc.string() }), {
    maxLength: MostFacts,
  }),
  pictures: fc.option(
    fc.record({
      label: fc.string(),
      items: fc.array(
        fc.record({ title: fc.string(), image: fc.option(fc.webUrl()) }),
        { maxLength: MostPictures },
      ),
    }),
  ),
});

describe("daysLeft", () => {
  it("only asks for days that are open and to come", async () => {
    await fc.assert(
      fc.property(days, day, (open, today) => {
        const left = daysLeft({ days: open }, today, usual.page);
        expect(left === null).toBe(isOver({ days: open }, today));
        if (left === null) return;
        const asked = dateRange(left.windowStartsOn, left.windowDays);
        expect(left.windowDays).toBeGreaterThan(0);
        expect(left.windowDays).toBeLessThanOrEqual(MAX_WINDOW_DAYS);
        for (const date of asked) {
          expect(date >= open.from && date <= open.to && date >= today).toBe(
            true,
          );
        }
      }),
    );
  });
});

describe("draftFor", () => {
  const fallback = {
    windowStartsOn: "2027-01-01",
    windowDays: 14,
    durationMinutes: 120,
  };

  it("makes a sortie that can be sent as it is", async () => {
    await fc.assert(
      fc.property(subject, card, day, (about, known, today) => {
        const draft = {
          ...EMPTY_SORTIE,
          ...draftFor(about, known, today, usual.page),
        };
        expect(Schema.is(SortieDraftSchema)(draft)).toBe(true);
        const asked = readDraft(draft, draft.days ?? fallback, "Europe/Paris");
        const taken = read(
          NewSortie,
          asked._tag === "Success" && asked.success,
        );
        expect(taken).toMatchObject({
          subjects: [about],
          locationName: known.place ?? "",
          timezone: known.timezone ?? "Europe/Paris",
        });
      }),
    );
  });

  it("leaves alone what a card knows nothing of", async () => {
    await fc.assert(
      fc.property(
        subject,
        card,
        day,
        fc.string(),
        (about, known, today, typed) => {
          const before = { ...EMPTY_SORTIE, guests: typed, description: typed };
          const { guests, description } = {
            ...before,
            ...draftFor(about, known, today, usual.page),
          };
          expect({ guests, description }).toEqual({
            guests: typed,
            description: typed,
          });
        },
      ),
    );
  });
});
