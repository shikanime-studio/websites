import type { Kept } from "./kept";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { usualListsKept } from "../usual";
import { withMoved } from "./kept";

const none: Kept["moved"] = new Map();
const visits = fc.array(fc.tuple(fc.string(), fc.nat()), { minLength: 1 });

describe("the way back to a list", () => {
  it("knows how far it had moved at the last places, and no more", () => {
    fc.assert(
      fc.property(visits, (visits) => {
        const moved = visits.reduce(
          (known, [place, by]) => withMoved(known, place, by),
          none,
        );
        expect(moved.size).toBeLessThanOrEqual(usualListsKept);
        const [place, by] = visits.at(-1)!;
        expect(moved.get(place)).toBe(by);
      }),
    );
  });

  it("keeps nothing where the browser names no place", () => {
    const moved = new Map([["a", 1]]);
    expect(withMoved(moved, null, 2)).toBe(moved);
  });
});
