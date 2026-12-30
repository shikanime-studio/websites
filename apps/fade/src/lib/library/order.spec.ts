import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { inOrder } from "./order";

const value = fc.option(fc.integer({ min: -3, max: 3 }));
const items = fc
  .array(value)
  .map((values) => values.map((value, index) => ({ value, index })));
const direction = fc.constantFrom("usual", "reversed");

describe("the order of photos", () => {
  it("has all of them, by their value, and then as they were", async () => {
    await fc.assert(
      fc.property(items, direction, (all, direction) => {
        const ordered = inOrder(all, direction, ({ value }) => value);
        expect(new Set(ordered)).toEqual(new Set(all));
        expect(ordered).toHaveLength(all.length);
        ordered.slice(1).forEach((after, i) => {
          const before = ordered[i]!;
          if (before.value === after.value) {
            expect(before.index).toBeLessThan(after.index);
            return;
          }
          // What has no value is last, whichever way it goes.
          expect(before.value).not.toBeNull();
          if (after.value === null) return;
          expect(before.value! < after.value).toBe(direction === "usual");
        });
      }),
    );
  });
});
