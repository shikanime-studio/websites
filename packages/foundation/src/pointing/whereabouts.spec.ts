import type { Box } from "./whereabouts";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { shared } from "./whereabouts";

interface Point {
  readonly x: number;
  readonly y: number;
}

const boxes: fc.Arbitrary<Box> = fc.record({
  left: fc.integer({ min: -50, max: 50 }),
  top: fc.integer({ min: -50, max: 50 }),
  width: fc.integer({ min: 1, max: 50 }),
  height: fc.integer({ min: 1, max: 50 }),
});
const points: fc.Arbitrary<Point> = fc.record({
  x: fc.integer({ min: -50, max: 100 }),
  y: fc.integer({ min: -50, max: 100 }),
});

const holds = (box: Box | null, { x, y }: Point): boolean =>
  box !== null &&
  x >= box.left &&
  x < box.left + box.width &&
  y >= box.top &&
  y < box.top + box.height;

describe("shared", () => {
  it("holds a point exactly when both boxes do", async () => {
    await fc.assert(
      fc.property(boxes, boxes, points, (a, b, point) => {
        expect(holds(shared(a, b), point)).toBe(
          holds(a, point) && holds(b, point),
        );
      }),
      { numRuns: 1000 },
    );
  });

  it("is the box itself, with itself", async () => {
    await fc.assert(
      fc.property(boxes, (box) => {
        expect(shared(box, box)).toEqual(box);
      }),
    );
  });
});
