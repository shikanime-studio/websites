import type { ProfileDraft, SortieDraft } from "./draft";
import { make } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import {
  EMPTY_SORTIE,
  forgetDrafts,
  formDrafts,
  profileDraftAtom,
  sortieDraftAtom,
} from "./draft";

const text = fc.string();
const degrees = fc.option(fc.integer({ min: -90, max: 90 }));

const sorties: fc.Arbitrary<SortieDraft> = fc.record({
  kind: fc.constantFrom("shoot", "outing"),
  title: text,
  days: fc.option(
    fc.record({
      windowStartsOn: text,
      windowDays: fc.nat(),
      durationMinutes: fc.nat(),
    }),
  ),
  place: fc.option(fc.record({ label: text, lat: degrees, lon: degrees })),
  about: fc.option(
    fc.record({
      app: fc.constant("reiya"),
      key: fc.uuid(),
      title: fc.string(),
      timezone: fc.option(fc.string()),
    }),
  ),
  photographer: fc.option(fc.record({ handle: text, name: text })),
});

const profiles: fc.Arbitrary<ProfileDraft> = fc.record({
  headline: text,
  bio: text,
  location: text,
  instagram: text,
  acceptRequests: fc.boolean(),
  links: fc.array(fc.record({ label: text, url: text })),
});

/** A page of its own on the same tab, as after a refresh. */
function read<A>(atom: Parameters<ReturnType<typeof make>["get"]>[0]): A {
  const registry = make();
  const value = registry.get(atom) as A;
  registry.dispose();
  return value;
}

beforeEach(() => {
  sessionStorage.clear();
});

describe("a draft", async () => {
  it("is found again after a refresh, whatever was typed", async () => {
    await fc.assert(
      fc.property(sorties, (draft) => {
        const registry = make();
        registry.mount(sortieDraftAtom);
        registry.set(sortieDraftAtom, draft);
        registry.dispose();
        expect(read(sortieDraftAtom)).toEqual(draft);
      }),
      { numRuns: 50 },
    );
  });

  it("is kept for each form of each sortie, and for no other", async () => {
    await fc.assert(
      fc.property(
        fc.uniqueArray(fc.uuid(), { minLength: 2, maxLength: 2 }),
        fc.array(fc.record({ name: text, email: text })),
        fc.option(fc.record({ label: text, lat: degrees, lon: degrees })),
        ([one = "", other = ""], guests, place) => {
          const registry = make();
          registry.set(formDrafts.guests(one), { value: guests });
          registry.set(formDrafts.place(one), { value: place });
          registry.dispose();
          expect(read(formDrafts.guests(one))).toEqual({ value: guests });
          // No place is a choice too, unlike no draft.
          expect(read(formDrafts.place(one))).toEqual({ value: place });
          expect(read(formDrafts.notes(one))).toBeNull();
          expect(read(formDrafts.guests(other))).toBeNull();
        },
      ),
      { numRuns: 50 },
    );
  });

  it("starts empty when what is stored cannot be read", async () => {
    await fc.assert(
      fc.property(fc.string(), (text) => {
        sessionStorage.setItem("sorties:draft:sortie", text);
        expect(read(sortieDraftAtom)).toEqual(EMPTY_SORTIE);
      }),
      { numRuns: 50 },
    );
  });

  it("is gone after signing out, and nothing else is", async () => {
    await fc.assert(
      fc.property(profiles, (draft) => {
        const registry = make();
        registry.mount(profileDraftAtom);
        registry.set(profileDraftAtom, draft);
        registry.dispose();
        sessionStorage.setItem("other", "kept");
        forgetDrafts(sessionStorage);
        expect(read(profileDraftAtom)).toBeNull();
        expect(sessionStorage.getItem("other")).toBe("kept");
      }),
      { numRuns: 50 },
    );
  });
});
