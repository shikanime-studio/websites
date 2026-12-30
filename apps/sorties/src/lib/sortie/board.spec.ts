import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  countByStatus,
  findSorties,
  needsSearch,
  readBoardSearch,
  readRequest,
} from "./board";
import { SORTIE_STATUSES } from "./sortie";

const statuses = fc.constantFrom(...SORTIE_STATUSES);
const sorties = fc.array(
  fc.record({
    title: fc.string(),
    characterNames: fc.string(),
    locationName: fc.string(),
    status: statuses,
  }),
  { maxLength: 12 },
);

describe("findSorties", () => {
  it("lists all of them, in their order, when nothing is asked", async () => {
    await fc.assert(
      fc.property(sorties, (all) => {
        expect(findSorties(all, {})).toEqual(all);
      }),
    );
  });

  it("finds a sortie by any part of its words, in any case", async () => {
    await fc.assert(
      fc.property(
        sorties.filter((all) => all.length > 0),
        fc.nat(),
        fc.constantFrom("title", "characterNames", "locationName"),
        fc.nat(),
        fc.nat(),
        (all, pick, field, from, length) => {
          const sortie = all[pick % all.length];
          if (!sortie) return;
          const q = sortie[field].slice(from % 10, (from % 10) + (length % 10));
          const { status } = sortie;
          expect(findSorties(all, { q, status })).toContain(sortie);
          expect(findSorties(all, { q: q.toLowerCase() })).toContain(sortie);
        },
      ),
    );
  });

  it("asks for the words and the status at once", async () => {
    await fc.assert(
      fc.property(sorties, fc.string(), statuses, (all, q, status) => {
        expect(findSorties(all, { q, status })).toEqual(
          findSorties(findSorties(all, { q }), { status }),
        );
      }),
    );
  });
});

describe("countByStatus", () => {
  it("counts each sortie once", async () => {
    await fc.assert(
      fc.property(sorties, (all) => {
        const counts = countByStatus(all);
        expect(counts.map(({ status }) => status)).toEqual([
          ...SORTIE_STATUSES,
        ]);
        expect(counts.reduce((sum, { count }) => sum + count, 0)).toBe(
          all.length,
        );
      }),
    );
  });
});

describe("needsSearch", () => {
  it("never hides a search that leaves something out", async () => {
    await fc.assert(
      fc.property(
        sorties,
        fc.record({ q: fc.string(), status: statuses }, { requiredKeys: [] }),
        (all, search) => {
          if (findSorties(all, search).length < all.length) {
            expect(needsSearch(all, search)).toBe(true);
          }
        },
      ),
    );
  });
});

describe("readBoardSearch", () => {
  it("accepts anything, and its own answer unchanged", async () => {
    await fc.assert(
      fc.property(
        fc.record(
          {
            about: fc.oneof(
              fc.anything(),
              fc.uuid().map((key) => `reiya:${key}`),
            ),
            q: fc.anything(),
            status: fc.anything(),
          },
          { requiredKeys: [] },
        ),
        (given) => {
          const read = readBoardSearch(given);
          expect(readBoardSearch(read)).toEqual(read);
        },
      ),
    );
  });

  it("keeps a search and a status", async () => {
    await fc.assert(
      fc.property(
        fc.oneof(fc.string(), fc.integer()),
        statuses,
        (q, status) => {
          expect(readBoardSearch({ q, status })).toEqual({
            q: String(q),
            status,
          });
        },
      ),
    );
  });
});

describe("readRequest", () => {
  it("keeps what a link can ask for, and nothing else", async () => {
    const handle = fc.stringMatching(/^[a-z0-9-]{2,48}$/);
    await fc.assert(
      fc.property(fc.constantFrom("shoot", "outing"), handle, (kind, slug) => {
        const asked = { kind, for: slug };
        expect(readRequest(asked)).toEqual(asked);
        expect(readBoardSearch(asked)).toEqual(asked);
      }),
    );
    await fc.assert(
      fc.property(fc.anything(), (junk) => {
        const { kind = "outing", for: slug = "ok" } = readRequest({
          kind: junk,
          for: junk,
        });
        expect(["shoot", "outing"]).toContain(kind);
        expect(slug).toMatch(/^[a-z0-9-]{2,48}$/);
      }),
    );
  });

  it("reads a handle of digits alone, which the router makes a number", () => {
    expect(readRequest({ for: 2027 })).toEqual({ for: "2027" });
  });
});
