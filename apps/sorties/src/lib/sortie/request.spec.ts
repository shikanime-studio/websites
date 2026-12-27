import type { SortieDraft } from "../draft";
import { Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { EMPTY_SORTIE } from "../draft";
import { faultyFields, readDraft } from "./request";

const word = fc.stringMatching(/^[a-z]{1,8}$/);
const blank = fc.constantFrom("", " ", "\t ");
const email = word.map((name) => `${name}@example.com`);
const degrees = fc.option(fc.integer({ min: -90, max: 90 }));
const days = {
  windowStart: "2027-01-01",
  windowDays: 14,
  durationMinutes: 120,
};

/** A draft that can be sent. */
const ready: fc.Arbitrary<SortieDraft> = fc.record({
  kind: fc.constantFrom("shoot", "outing"),
  title: word,
  description: fc.string(),
  knowsDate: fc.boolean(),
  date: fc.option(fc.constant("2027-01-02T10:30:00")),
  days: fc.constant(null),
  location: fc.oneof(
    blank.map((text) => ({ text, place: null })),
    fc.record({
      text: word,
      place: fc.record({ label: word, lat: degrees, lon: degrees }),
    }),
  ),
  convention: fc.option(
    fc.record({
      slug: word,
      name: word,
      timezone: fc.option(fc.constantFrom("Asia/Tokyo", "Europe/London")),
    }),
  ),
  guests: fc.uniqueArray(email, { maxLength: 4 }).map((all) => all.join("\n")),
  photographer: fc.option(fc.record({ handle: word, name: fc.string() })),
  photographerEmail: fc.oneof(blank, email),
  characters: fc.array(
    fc.record({ name: word, series: fc.oneof(blank, word) }),
  ),
  cast: fc.array(
    fc.record({
      id: word,
      role: fc.constantFrom("photographer", "cosplayer", "assistant"),
      name: word,
    }),
  ),
});

const read = (draft: SortieDraft) => readDraft(draft, days, "Europe/Paris");
const problemOf = (draft: SortieDraft) =>
  Result.match(read(draft), {
    onFailure: (problem) => problem,
    onSuccess: () => null,
  });

describe("readDraft", () => {
  it("asks for what was typed", async () => {
    await fc.assert(
      fc.property(ready, (draft) => {
        const asked = Result.getOrThrow(read(draft));
        const { place } = draft.location;
        const isShoot = draft.kind === "shoot";
        expect(asked).toMatchObject({
          kind: draft.kind,
          title: draft.title,
          description: draft.description,
          locationName: place?.label ?? "",
          timezone: draft.convention?.timezone ?? "Europe/Paris",
          convention: draft.convention?.slug,
        });
        expect(asked.locationLat).toBe(place?.lat ?? undefined);
        expect(asked.invitees.map((guest) => guest.email)).toEqual(
          draft.guests.split("\n").filter(Boolean),
        );
        expect(asked.characterName.length).toBeLessThanOrEqual(120);
        if (!isShoot) expect([asked.characters, asked.cast]).toEqual([[], []]);
      }),
    );
  });

  it("asks one photographer, whose page goes before an address", async () => {
    await fc.assert(
      fc.property(ready, (draft) => {
        const { photographerHandle: handle, photographerEmail: email } =
          Result.getOrThrow(read(draft));
        const named = draft.kind === "shoot" ? draft.photographer : null;
        const typed = draft.photographerEmail.trim();
        expect(handle).toBe(named?.handle);
        expect(email).toBe(
          draft.kind === "shoot" && !named && typed ? typed : undefined,
        );
      }),
    );
  });

  it("gives a date or days to choose from, never both", async () => {
    await fc.assert(
      fc.property(ready, (draft) => {
        const { shootingDate, window } = Result.getOrThrow(read(draft));
        expect(window).toEqual(draft.knowsDate ? undefined : days);
        expect(shootingDate).toBe(
          draft.knowsDate && draft.date ? "2027-01-02T10:30" : undefined,
        );
      }),
    );
  });

  it("names the first thing to correct", async () => {
    await fc.assert(
      fc.property(ready, blank, word, (draft, title, typed) => {
        const lost = { ...draft, location: { text: typed, place: null } };
        const guests = { ...draft, guests: typed };
        expect(problemOf(lost)?._tag).toBe("NoPlace");
        expect(problemOf(guests)).toMatchObject({
          _tag: "Guests",
          invalid: [typed],
        });
        expect(problemOf({ ...lost, title })?._tag).toBe("Fields");
      }),
    );
  });
});

describe("faultyFields", () => {
  it("needs a title, and an address that is one for a shoot alone", async () => {
    await fc.assert(
      fc.property(ready, word, (draft, photographerEmail) => {
        expect(faultyFields({ ...draft, photographerEmail })).toEqual({
          title: false,
          photographerEmail: draft.kind === "shoot" && !draft.photographer,
        });
      }),
    );
    expect(faultyFields(EMPTY_SORTIE)).toEqual({
      title: true,
      photographerEmail: false,
    });
  });
});
