import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  canTransition,
  isFinal,
  isSortieStatus,
  mapEmbedUrl,
  mapLinkUrl,
  MAX_PHOTO_BYTES,
  nextStatuses,
  photoFault,
  photoObjectKey,
  SORTIE_STATUSES,
  whereabouts,
} from "./sortie";

const kinds = fc.constantFrom("shoot", "outing");
const statuses = fc.constantFrom(...SORTIE_STATUSES);
const rank = (status: (typeof SORTIE_STATUSES)[number]) =>
  SORTIE_STATUSES.indexOf(status);

describe("the stages of a sortie", () => {
  it("only ever move forward, and end where nothing follows", async () => {
    await fc.assert(
      fc.property(
        kinds,
        statuses,
        fc.boolean(),
        fc.array(fc.nat(), { minLength: 5, maxLength: 5 }),
        (kind, start, isDated, picks) => {
          let status = start;
          for (const pick of picks) {
            const next = nextStatuses(kind, status, isDated);
            const to = next[pick % next.length];
            if (!to) break;
            expect(rank(to)).toBeGreaterThan(rank(status));
            status = to;
          }
          expect(isFinal(kind, status)).toBe(true);
        },
      ),
    );
  });

  it("say that the date is set only when there is one", async () => {
    await fc.assert(
      fc.property(kinds, statuses, (kind, from) => {
        expect(canTransition(kind, from, "scheduled", false)).toBe(false);
      }),
    );
    expect(canTransition("shoot", "accepted", "scheduled", true)).toBe(true);
  });

  it("deliver photos of a shoot, never of an outing", async () => {
    await fc.assert(
      fc.property(statuses, fc.boolean(), (from, isDated) => {
        expect(canTransition("outing", from, "delivered", isDated)).toBe(false);
        expect(canTransition("shoot", from, "delivered", isDated)).toBe(
          from === "completed",
        );
      }),
    );
  });

  it("have these names and no others", async () => {
    await fc.assert(
      fc.property(fc.oneof(statuses, fc.string()), (value) => {
        expect(isSortieStatus(value)).toBe(
          (SORTIE_STATUSES as readonly string[]).includes(value),
        );
      }),
    );
  });
});

describe("maps", () => {
  it("find any place as it was written", async () => {
    await fc.assert(
      fc.property(fc.string({ unit: "grapheme" }), (place) => {
        expect(new URL(mapEmbedUrl(place)).searchParams.get("q")).toBe(place);
        expect(new URL(mapLinkUrl(place)).searchParams.get("query")).toBe(
          place,
        );
      }),
    );
  });
});

describe("whereabouts", () => {
  const words = fc.constantFrom("", "Parc de Bercy", "Lyon");
  const degrees = fc.option(fc.integer({ min: -80, max: 80 }));

  it("are known as soon as anything of the place is", async () => {
    await fc.assert(
      fc.property(words, words, degrees, degrees, (name, query, lat, lng) => {
        const found = whereabouts({
          locationName: name,
          locationAddress: query,
          locationLat: lat,
          locationLng: lng,
        });
        const isPinned = lat !== null && lng !== null;
        expect(found !== "").toBe(isPinned || name !== "" || query !== "");
        if (isPinned) expect(found).toBe(`${String(lat)},${String(lng)}`);
      }),
    );
  });
});

describe("photos", () => {
  it("have a key of their own, that ends in their type", async () => {
    const ids = fc.uuid();
    await fc.assert(
      fc.property(ids, ids, ids, ids, (sortie, photo, other, another) => {
        const key = photoObjectKey(sortie, photo, "image/webp");
        expect(key).toMatch(/^sorties\/.*\.webp$/);
        expect(key === photoObjectKey(other, another, "image/webp")).toBe(
          sortie === other && photo === another,
        );
      }),
    );
  });

  it("are taken when browsers show them and they are not too large", async () => {
    const type = fc.constantFrom("image/jpeg", "image/webp", "image/gif");
    const size = fc.oneof(
      fc.nat(2 * MAX_PHOTO_BYTES),
      fc.constantFrom(MAX_PHOTO_BYTES, MAX_PHOTO_BYTES + 1),
    );
    await fc.assert(
      fc.property(type, size, (type, size) => {
        const isTaken = type !== "image/gif" && size <= MAX_PHOTO_BYTES;
        expect(photoFault({ type, size }) === null).toBe(isTaken);
      }),
    );
    expect(photoFault({ type: "image/svg+xml", size: 1 })).not.toBeNull();
  });
});
