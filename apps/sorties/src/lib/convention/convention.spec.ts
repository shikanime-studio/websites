import type { Convention } from "@shikanime-studio/reiya-sdk/conventions";
import { MAX_WINDOW_DAYS } from "@shikanime-studio/sorties-sdk/contract";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { EMPTY_SORTIE, SortieDraftSchema } from "../draft";
import { NewSortie, read } from "../inputs";
import { dateRange } from "../planner/zone";
import { readDraft } from "../sortie/request";
import { daysLeft, draftFor, isOver } from "./convention";

const slug = fc
  .array(fc.stringMatching(/^[a-z0-9]{1,8}$/), { minLength: 1, maxLength: 5 })
  .map((words) => words.join("-"));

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

const convention: fc.Arbitrary<Convention> = fc.record({
  slug,
  name: fc.stringMatching(/^[A-Z][a-z ]{0,150}[a-z]$/),
  days: fc.option(days),
  place: fc.option(fc.stringMatching(/^[A-Z][a-z]{1,40}$/)),
  timezone: fc.option(fc.constantFrom("Asia/Tokyo", "America/Los_Angeles")),
  point: fc.option(
    fc.record({
      lat: fc.integer({ min: -90, max: 90 }),
      lng: fc.integer({ min: -180, max: 180 }),
    }),
  ),
  booths: fc.array(
    fc.record({ id: fc.uuid(), name: fc.string(), itemCount: fc.nat() }),
  ),
  merch: fc.array(
    fc.record({
      id: fc.uuid(),
      title: fc.string(),
      images: fc.array(fc.record({ src: fc.webUrl() })),
    }),
  ),
});

describe("daysLeft", () => {
  it("only asks for days when the convention is open and to come", async () => {
    await fc.assert(
      fc.property(days, day, (open, today) => {
        const left = daysLeft({ days: open }, today);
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
      fc.property(convention, day, (known, today) => {
        const draft = { ...EMPTY_SORTIE, ...draftFor(known, today) };
        expect(Schema.is(SortieDraftSchema)(draft)).toBe(true);
        const asked = readDraft(draft, draft.days ?? fallback, "Europe/Paris");
        const taken = read(
          NewSortie,
          asked._tag === "Success" && asked.success,
        );
        expect(taken).toMatchObject({
          kind: "outing",
          convention: known.slug,
          locationName: known.place ?? "",
          timezone: known.timezone ?? "Europe/Paris",
        });
      }),
    );
  });

  it("leaves alone what a convention knows nothing of", async () => {
    await fc.assert(
      fc.property(convention, day, fc.string(), (known, today, typed) => {
        const before = { ...EMPTY_SORTIE, guests: typed, description: typed };
        const { guests, description } = {
          ...before,
          ...draftFor(known, today),
        };
        expect({ guests, description }).toEqual({
          guests: typed,
          description: typed,
        });
      }),
    );
  });
});
