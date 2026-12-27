import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  canTransition,
  isAllowedImageType,
  isFinal,
  isSortieStatus,
  mapEmbedUrl,
  mapLinkUrl,
  nextStatuses,
  photoObjectKey,
  SORTIE_STATUSES,
} from "./sortie";

const kinds = fc.constantFrom("shoot", "outing");
const statuses = fc.constantFrom(...SORTIE_STATUSES);
const rank = (status: (typeof SORTIE_STATUSES)[number]) =>
  SORTIE_STATUSES.indexOf(status);

describe("the stages of a sortie", () => {
  it("only ever move forward, and end where nothing follows", () => {
    fc.assert(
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

  it("say that the date is set only when there is one", () => {
    fc.assert(
      fc.property(kinds, statuses, (kind, from) => {
        expect(canTransition(kind, from, "scheduled", false)).toBe(false);
      }),
    );
    expect(canTransition("shoot", "accepted", "scheduled", true)).toBe(true);
  });

  it("deliver photos of a shoot, never of an outing", () => {
    fc.assert(
      fc.property(statuses, fc.boolean(), (from, isDated) => {
        expect(canTransition("outing", from, "delivered", isDated)).toBe(false);
        expect(canTransition("shoot", from, "delivered", isDated)).toBe(
          from === "completed",
        );
      }),
    );
  });

  it("have these names and no others", () => {
    fc.assert(
      fc.property(fc.oneof(statuses, fc.string()), (value) => {
        expect(isSortieStatus(value)).toBe(
          (SORTIE_STATUSES as readonly string[]).includes(value),
        );
      }),
    );
  });
});

describe("maps", () => {
  it("find any place as it was written", () => {
    fc.assert(
      fc.property(fc.string({ unit: "grapheme" }), (place) => {
        expect(new URL(mapEmbedUrl(place)).searchParams.get("q")).toBe(place);
        expect(new URL(mapLinkUrl(place)).searchParams.get("query")).toBe(
          place,
        );
      }),
    );
  });
});

describe("photos", () => {
  it("have a key of their own, that ends in their type", () => {
    const ids = fc.nat();
    fc.assert(
      fc.property(ids, ids, ids, ids, (sortie, photo, other, another) => {
        const key = photoObjectKey(sortie, photo, "image/webp");
        expect(key).toMatch(/^sorties\/.*\.webp$/);
        expect(key === photoObjectKey(other, another, "image/webp")).toBe(
          sortie === other && photo === another,
        );
      }),
    );
  });

  it("are of a type that every browser shows", () => {
    expect(isAllowedImageType("image/jpeg")).toBe(true);
    expect(isAllowedImageType("image/gif")).toBe(false);
    expect(isAllowedImageType("image/svg+xml")).toBe(false);
  });
});
