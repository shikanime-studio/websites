import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Closeness, draggedTo } from "./close-atoms";

const part = fc.double({ min: 0, max: 1, noNaN: true });
const spot = fc.record({ x: part, y: part });
const pixels = fc.integer({ min: -5000, max: 5000 });
const moved = fc.record({ x: pixels, y: pixels });
const side = fc.integer({ min: 1, max: 4000 });
const box = fc.record({ width: side, height: side });

describe("draggedTo", () => {
  it("never leaves the photo", async () => {
    await fc.assert(
      fc.property(spot, moved, box, (from, by, size) => {
        const { x, y } = draggedTo(from, by, size);
        for (const at of [x, y]) {
          expect(at).toBeGreaterThanOrEqual(0);
          expect(at).toBeLessThanOrEqual(1);
        }
      }),
    );
  });

  it("moves the photo as far as the finger, until its edge", async () => {
    await fc.assert(
      fc.property(spot, moved, box, (from, by, size) => {
        const to = draggedTo(from, by, size);
        // A scaled photo begins this far to the left of its box.
        const left = (at: number) => -at * size.width * (Closeness - 1);
        if (to.x > 0 && to.x < 1)
          expect(left(to.x) - left(from.x)).toBeCloseTo(by.x, 5);
      }),
    );
  });
});
