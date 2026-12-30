import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { curvePath, levelsPath } from "./curve-path";

const level = fc.double({ min: 0, max: 1, noNaN: true });

/** The places of a path, from 0 to 1, up from the bottom. */
const placesOf = (path: string) =>
  Array.from(
    path.matchAll(/([\d.e-]+),([\d.e-]+)/g),
    ([, x, y]) => [Number(x) / 100, 1 - Number(y) / 100] as const,
  );

describe("curvePath", () => {
  it("goes from left to right through what the curve says", async () => {
    await fc.assert(
      fc.property(level, level, (from, to) => {
        const at = (x: number) => from + (to - from) * x;
        const { path } = curvePath(at);
        const places = placesOf(path);
        expect(places[0]![0]).toBe(0);
        expect(places.at(-1)![0]).toBe(1);
        for (const [x, y] of places) expect(y).toBeCloseTo(at(x), 3);
      }),
    );
  });

  it("knows a curve that does nothing", async () => {
    expect(curvePath((x) => x).isLine).toBe(true);
    const by = fc.double({ min: 0.001, max: 0.5, noNaN: true });
    await fc.assert(
      fc.property(by, (off) => {
        expect(curvePath((x) => x * (1 - off)).isLine).toBe(false);
      }),
    );
  });
});

describe("levelsPath", () => {
  const counts = fc.array(fc.double({ min: 0, max: 100, noNaN: true }), {
    ...{ minLength: 2, maxLength: 40 },
  });

  it("is as high as its share, and higher where there is more", async () => {
    await fc.assert(
      fc.property(counts, level, (levels, share) => {
        fc.pre(Math.max(...levels) > 1);
        const heights = placesOf(levelsPath(levels, share))
          .slice(1, -1)
          .map(([, y]) => y);
        expect(heights).toHaveLength(levels.length);
        expect(Math.max(...heights)).toBeCloseTo(share, 3);
        heights.forEach((height, i) => {
          heights.forEach((other, j) => {
            if (levels[i]! > levels[j]!) {
              expect(height).toBeGreaterThanOrEqual(other - 1e-6);
            }
          });
        });
      }),
    );
  });

  it("is nothing for a photo that has not been counted", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 40 }), (length) => {
        const none = Array.from<number>({ length }).fill(0);
        expect(levelsPath(none, 1)).toBe("");
      }),
    );
  });
});
