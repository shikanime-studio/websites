import { Spot } from "@shikanime-studio/guide";
import { Equal } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { backIn, openIn, startOfTrail } from "./trail";

const spot = fc.record(
  {
    path: fc.constantFrom("", "guides", "guides/export"),
    part: fc.constantFrom("a", "b"),
  },
  { requiredKeys: ["path"] },
);
const spots = fc.array(spot, { maxLength: 40 });
const trail = spots.map((all) => all.reduce(openIn, startOfTrail));

describe("openIn", () => {
  it("shows what was opened last", async () => {
    await fc.assert(
      fc.property(trail, spot, (before, next) => {
        expect(openIn(before, next).now).toEqual(next);
      }),
    );
  });

  it("is taken back by one step, unless it was already there", async () => {
    await fc.assert(
      fc.property(trail, spot, (before, next) => {
        const after = openIn(before, next);
        const isThere = Equal.equals(before.now, next);
        expect(isThere ? after : backIn(after)).toEqual(before);
      }),
    );
  });
});

describe("backIn", () => {
  it("ends at the first page, and stays there", async () => {
    await fc.assert(
      fc.property(trail, (one) => {
        const start = one.before.reduce(backIn, one);
        expect(start).toEqual({ before: [], now: Spot.first });
        expect(backIn(start)).toEqual(start);
      }),
    );
  });
});
