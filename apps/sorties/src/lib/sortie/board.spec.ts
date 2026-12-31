import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  countByStatus,
  findSorties,
  needsSearch,
  readBoardSearch,
} from "./board";
import { SORTIE_STATUSES } from "./sortie";

const statuses = fc.constantFrom(...SORTIE_STATUSES);
const sorties = fc.array(
  fc.record({
    title: fc.string(),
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
        fc.constantFrom("title", "locationName"),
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
        fc.nat(12),
        (all, search, fewSorties) => {
          const needs = needsSearch(all, search, { fewSorties });
          const isHiding = findSorties(all, search).length < all.length;
          if (isHiding || all.length > fewSorties) expect(needs).toBe(true);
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
