import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ClosestPoints, inOrder, withSlopes } from "./curve-points";

const level = fc.double({ min: 0, max: 1, noNaN: true });
const anyPoints = fc.array(fc.record({ x: level, y: level }), {
  maxLength: 12,
});

describe("inOrder", () => {
  it("goes from left to right with room between, and forgets no place", async () => {
    await fc.assert(
      fc.property(anyPoints, (points) => {
        const kept = inOrder(points);
        kept.slice(1).forEach(({ x }, i) => {
          expect(x - kept[i]!.x).toBeGreaterThanOrEqual(ClosestPoints - 1e-6);
        });
        for (const point of points) {
          const nearest = Math.min(
            ...kept.map(({ x }) => point.x - x).map(Math.abs),
          );
          expect(nearest).toBeLessThan(ClosestPoints);
        }
        expect(inOrder(kept)).toEqual(kept);
      }),
    );
  });
});

describe("withSlopes", () => {
  it("is a straight line through points on one", async () => {
    const line = fc.tuple(level, level);
    await fc.assert(
      fc.property(anyPoints, line, (points, [start, end]) => {
        const placed = inOrder(points).map(({ x }) => ({
          ...{ x, y: start + (end - start) * x },
        }));
        fc.pre(placed.length > 1);
        for (const { slope } of withSlopes(placed)) {
          expect(slope).toBeCloseTo(end - start, 6);
        }
      }),
    );
  });

  it("never points down between points that go up, nor up between falling ones", async () => {
    await fc.assert(
      fc.property(anyPoints, fc.constantFrom(1, -1), (points, way) => {
        const heights = points.map(({ y }) => y).sort((a, b) => way * (a - b));
        const placed = inOrder(points).map(({ x }, i) => ({
          ...{ x, y: heights[i]! },
        }));
        for (const { slope } of withSlopes(placed)) {
          expect(slope * way).toBeGreaterThanOrEqual(0);
        }
      }),
    );
  });

  it("is the same from right to left", async () => {
    await fc.assert(
      fc.property(anyPoints, (points) => {
        const placed = inOrder(points);
        const turned = placed.map(({ x, y }) => ({ x: 1 - x, y })).reverse();
        const back = withSlopes(turned).reverse();
        withSlopes(placed).forEach(({ slope }, i) => {
          expect(Math.abs(slope + back[i]!.slope)).toBeLessThan(
            1e-6 + Math.abs(slope) * 1e-6,
          );
        });
      }),
    );
  });
});
