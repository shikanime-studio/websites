import * as fc from "fast-check";
import tgpu from "typegpu";
import { describe, expect, it } from "vitest";
import { reduce, shareOf, spanOf } from "./reduce";

const ratios = fc.double({ min: 0.05, max: 40, noNaN: true });

describe("reduce", () => {
  it("counts every pixel of the drawing as much as any other", async () => {
    await fc.assert(
      fc.property(ratios, fc.integer({ min: 1, max: 10 }), (ratio, shown) => {
        fc.pre(ratio >= 1);
        // All that the shown pixels take of each pixel between the edges.
        const taken = Array.from(
          { length: Math.floor(shown * ratio) },
          (_, pixel) =>
            Array.from({ length: shown }, (_, at) => {
              const span = spanOf((at + 0.5) * ratio, ratio);
              return shareOf(pixel, span.x, span.y);
            }).reduce((sum, share) => sum + share, 0),
        );
        for (const share of taken) expect(share).toBeCloseTo(1, 3);
      }),
    );
  });

  it("goes smoothly between two pixels of what is enlarged", async () => {
    const places = fc.double({ min: 1, max: 30, noNaN: true });
    await fc.assert(
      fc.property(ratios, places, (ratio, middle) => {
        fc.pre(ratio <= 1);
        const span = spanOf(middle, ratio);
        const first = Math.floor(middle - 0.5);
        const shares = [first, first + 1].map((pixel) =>
          shareOf(pixel, span.x, span.y),
        );
        const part = middle - 0.5 - first;
        expect(shares[0]).toBeCloseTo(1 - part, 3);
        expect(shares[1]).toBeCloseTo(part, 3);
      }),
    );
  });

  it("compiles to a shader", () => {
    expect(tgpu.resolve([reduce])).toContain("fn reduce");
  });
});
