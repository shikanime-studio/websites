import type { Rating } from "./ratings";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  flagAfterPress,
  Flags,
  mergeChanges,
  NotRated,
  StarCounts,
  starsAfterPress,
  withChanges,
} from "./ratings";

const stars = fc.constantFrom(...StarCounts);
const flag = fc.constantFrom(...Flags);
const rating: fc.Arbitrary<Rating> = fc.record({ stars, flag });
const change = fc.record({ stars, flag }, { requiredKeys: [] });
const key = fc.constantFrom<string>("a", "b", "c", "d");
const mapOf = <A>(value: fc.Arbitrary<A>) =>
  fc.array(fc.tuple(key, value)).map((entries) => new Map(entries));

describe("changes to ratings", () => {
  it("are the same at once as one after the other", async () => {
    await fc.assert(
      fc.property(
        ...[mapOf(rating), mapOf(change), mapOf(change)],
        (ratings, first, then) => {
          expect(withChanges(ratings, mergeChanges(first, then))).toEqual(
            withChanges(withChanges(ratings, first), then),
          );
        },
      ),
    );
  });

  it("leave what they don't name as it was", async () => {
    await fc.assert(
      fc.property(mapOf(rating), mapOf(change), (ratings, changes) => {
        const after = withChanges(ratings, changes);
        for (const [key, now] of after) {
          const before = ratings.get(key) ?? NotRated;
          expect(now).toEqual({ ...before, ...changes.get(key) });
        }
        expect([...after.keys()]).toEqual(
          expect.arrayContaining([...ratings.keys(), ...changes.keys()]),
        );
      }),
    );
  });
});

describe("a press", () => {
  it("gives what was pressed, and takes it away the second time", () => {
    for (const now of StarCounts) {
      for (const pressed of StarCounts) {
        const after = starsAfterPress(now, pressed);
        expect(after).toBe(now === pressed ? 0 : pressed);
        if (now !== pressed) expect(starsAfterPress(after, pressed)).toBe(0);
      }
    }
    for (const now of Flags) {
      for (const pressed of ["picked", "rejected"] as const) {
        const after = flagAfterPress(now, pressed);
        expect(after).toBe(now === pressed ? "unmarked" : pressed);
      }
    }
  });
});
