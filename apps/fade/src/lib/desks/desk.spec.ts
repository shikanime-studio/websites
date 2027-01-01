import type { Desk } from "./desk";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { deskOf, inOrder, lastUsedFirst, tooMany, used } from "./desk";

const project = fc.constantFrom("one", "two", "three");
const time = fc.integer({ min: 0, max: 20 });
const desk: fc.Arbitrary<Desk> = fc.record(
  {
    ...{ id: fc.uuid(), project, madeAt: time, usedAt: time },
    ...{ at: fc.constant({}), grids: fc.constant({}), name: fc.string() },
  },
  { requiredKeys: ["id", "project", "madeAt", "usedAt", "at", "grids"] },
);
const desks = fc
  .uniqueArray(desk, { selector: ({ id }) => id, maxLength: 8 })
  .map((all) => new Map(all.map((one) => [one.id, one])));
const some = desks.filter(({ size }) => size > 0);

describe("deskOf", () => {
  it("is the one asked for, or else the last one of the project", async () => {
    await fc.assert(
      fc.property(desks, project, fc.nat(), (all, of, at) => {
        const ofProject = [...all.values()].filter((one) => one.project === of);
        const last = Math.max(...ofProject.map(({ usedAt }) => usedAt));
        const found = deskOf(all, of);
        if (ofProject.length === 0) expect(found).toBeUndefined();
        else expect(found).toMatchObject({ project: of, usedAt: last });

        const asked = [...all.values()][at % Math.max(1, all.size)];
        if (asked === undefined) return;
        expect(deskOf(all, of, asked.id)).toBe(
          asked.project === of ? asked : found,
        );
      }),
    );
  });
});

describe("used", () => {
  it("comes first from then on, whatever the clock says", async () => {
    await fc.assert(
      fc.property(some, fc.nat(), time, (all, at, now) => {
        const one = [...all.values()][at % all.size]!;
        const stamp = { id: () => "", now: () => now };
        const after = new Map(all).set(one.id, used(all, one, stamp));
        expect(lastUsedFirst(after)[0]?.id).toBe(one.id);
        // None of them moves for it.
        expect(inOrder(after).map(({ id }) => id)).toEqual(
          inOrder(all).map(({ id }) => id),
        );
      }),
    );
  });
});

describe("tooMany", () => {
  it("leaves as many, and never takes one with a name", async () => {
    await fc.assert(
      fc.property(desks, fc.nat({ max: 8 }), (all, most) => {
        const gone = tooMany(all, most);
        const named = [...all.values()].filter((one) => "name" in one);
        expect(gone.every(({ name }) => name === undefined)).toBe(true);
        expect(all.size - gone.length).toBeLessThanOrEqual(most + named.length);
        for (const one of lastUsedFirst(all).slice(0, most))
          expect(gone).not.toContain(one);
      }),
    );
  });
});
