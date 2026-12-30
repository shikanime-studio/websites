import type { SortieDraft } from "../draft";
import { Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hasTitle, readDraft } from "./request";

const word = fc.stringMatching(/^[a-z]{1,8}$/);
const blank = fc.constantFrom("", " ", "\t ");
const degrees = fc.option(fc.integer({ min: -90, max: 90 }));
const firstDays = {
  windowStartsOn: "2027-01-01",
  windowDays: 14,
  durationMinutes: 120,
};

/** A draft that can be sent. */
const ready: fc.Arbitrary<SortieDraft> = fc.record({
  kind: fc.constantFrom("shoot", "outing"),
  title: word,
  days: fc.option(
    fc.record({
      windowStartsOn: fc.constantFrom("2027-02-03", "2027-04-05"),
      windowDays: fc.integer({ min: 1, max: 28 }),
      durationMinutes: fc.constantFrom(60, 240),
    }),
  ),
  place: fc.option(fc.record({ label: word, lat: degrees, lon: degrees })),
  about: fc.option(
    fc.record({
      app: fc.constant("reiya"),
      key: fc.uuid(),
      title: word,
      timezone: fc.option(fc.constantFrom("Asia/Tokyo", "Europe/London")),
    }),
  ),
  photographer: fc.option(fc.record({ handle: word, name: fc.string() })),
});

const read = (draft: SortieDraft) =>
  readDraft(draft, firstDays, "Europe/Paris");

describe("readDraft", () => {
  it("asks for what was typed, and what a link said", async () => {
    await fc.assert(
      fc.property(ready, (draft) => {
        const asked = Result.getOrThrow(read(draft));
        const { place } = draft;
        expect(asked).toMatchObject({
          kind: draft.kind,
          title: draft.title,
          locationName: place?.label ?? "",
          timezone: draft.about?.timezone ?? "Europe/Paris",
          subjects: draft.about
            ? [{ app: draft.about.app, key: draft.about.key }]
            : [],
          window: draft.days ?? firstDays,
          guests: [],
        });
        expect(asked.locationLat).toBe(place?.lat ?? undefined);
      }),
    );
  });

  it("asks a photographer for a shoot alone", async () => {
    await fc.assert(
      fc.property(ready, (draft) => {
        const asked = Result.getOrThrow(read(draft));
        expect(asked.photographerHandle).toBe(
          draft.kind === "shoot" ? draft.photographer?.handle : undefined,
        );
      }),
    );
  });

  it("asks for nothing without a title", async () => {
    await fc.assert(
      fc.property(ready, blank, (draft, title) => {
        expect(hasTitle(draft)).toBe(true);
        expect(Result.isFailure(read({ ...draft, title }))).toBe(true);
      }),
    );
  });
});
