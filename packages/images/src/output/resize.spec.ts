import type { Resize } from "./resize";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fitSize } from "../engine/graph/plan";
import { FullSize, longEdgeOf } from "./resize";

const side = fc.integer({ min: 1, max: 12_000 });
const size = fc.record({ width: side, height: side });
const resize: fc.Arbitrary<Resize> = fc.record({
  by: fc.constantFrom("long", "short", "megapixels", "percent"),
  to: fc.double({ min: 0.1, max: 12_000, noNaN: true }),
});

describe("longEdgeOf", () => {
  it("makes what was asked for, and never a larger photo", async () => {
    await fc.assert(
      fc.property(size, resize, ({ width, height }, asked) => {
        const long = Math.max(width, height);
        const edge = longEdgeOf({ width, height }, asked);
        expect(edge).toBeLessThanOrEqual(long);
        if (edge === long) return;
        const scale = edge / long;
        const became = {
          long: edge,
          short: Math.min(width, height) * scale,
          megapixels: (width * height * scale ** 2) / 1e6,
          percent: scale * 100,
        }[asked.by];
        expect(Math.abs(became / asked.to - 1)).toBeLessThan(1e-9);
      }),
    );
  });

  it("changes nothing at full size", async () => {
    await fc.assert(
      fc.property(size, ({ width, height }) => {
        const edge = longEdgeOf({ width, height }, FullSize);
        expect(fitSize(width, height, edge)).toEqual({ width, height });
      }),
    );
  });
});
