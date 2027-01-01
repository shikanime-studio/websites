import type { Stroke } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { usual } from "../../testings/policy";
import {
  isOtherShape,
  nearestRatio,
  paintedArea,
  regionFor,
  viewOf,
} from "./region";

const fillPolicy = usual.page.fill;
const share = fc.double({ min: 0, max: 1, noNaN: true });
const edge = fc.integer({ min: 100, max: 9000 });
const photo = fc.record({ width: edge, height: edge });
const stroke: fc.Arbitrary<Stroke> = fc.record({
  points: fc
    .array(fc.tuple(share, share), { minLength: 1, maxLength: 8 })
    .map((places) => places.flat()),
  size: fc.double({ min: 0.005, max: 0.2, noNaN: true }),
  softness: share,
  erase: fc.constant(false),
});
const strokes = fc.array(stroke, { minLength: 1, maxLength: 4 });
const ratios = fc.subarray(["1:1", "4:3", "3:4", "16:9", "9:16", "auto"]);

describe("the painted part", () => {
  it("holds all that was painted, and stays on the photo", async () => {
    await fc.assert(
      fc.property(strokes, photo, (painted, size) => {
        const area = paintedArea({ strokes: painted }, size)!;
        expect(area.left).toBeGreaterThanOrEqual(0);
        expect(area.top).toBeGreaterThanOrEqual(0);
        expect(area.left + area.width).toBeLessThanOrEqual(1 + 1e-9);
        expect(area.top + area.height).toBeLessThanOrEqual(1 + 1e-9);
        for (const { points } of painted) {
          for (const [at, value] of points.entries()) {
            const [from, length] =
              at % 2 === 0 ? [area.left, area.width] : [area.top, area.height];
            expect(value).toBeGreaterThanOrEqual(from - 1e-9);
            expect(value).toBeLessThanOrEqual(from + length + 1e-9);
          }
        }
      }),
    );
  });

  it("is nothing where one only erased", async () => {
    await fc.assert(
      fc.property(strokes, photo, (painted, size) => {
        const erased = painted.map((one) => ({ ...one, erase: true }));
        expect(paintedArea({ strokes: erased }, size)).toBeNull();
      }),
    );
  });
});

describe("what is sent", () => {
  it("holds the painted part, on the photo, no larger than allowed", async () => {
    await fc.assert(
      fc.property(strokes, photo, ratios, (painted, size, known) => {
        const inner = paintedArea({ strokes: painted }, size)!;
        const region = regionFor(inner, size, known, fillPolicy);
        const { area } = region;
        // Places are kept with a few digits.
        const near = 1e-3;
        expect(area.left).toBeLessThanOrEqual(inner.left + near);
        expect(area.top).toBeLessThanOrEqual(inner.top + near);
        expect(area.left + area.width).toBeGreaterThanOrEqual(
          inner.left + inner.width - near,
        );
        expect(area.top + area.height).toBeGreaterThanOrEqual(
          inner.top + inner.height - near,
        );
        expect(area.left).toBeGreaterThanOrEqual(0);
        expect(area.left + area.width).toBeLessThanOrEqual(1 + 1e-9);
        expect(area.top + area.height).toBeLessThanOrEqual(1 + 1e-9);
        expect(Math.max(region.size.width, region.size.height)).toBe(
          fillPolicy.longEdge,
        );
        const view = viewOf(region, size);
        expect(view.scale).toBeGreaterThan(0);
        expect(view.scale).toBeLessThanOrEqual(1);
      }),
    );
  });

  it("has proportions that the model knows, if it knows any", async () => {
    await fc.assert(
      fc.property(strokes, photo, ratios, (painted, size, known) => {
        const inner = paintedArea({ strokes: painted }, size)!;
        const region = regionFor(inner, size, known, fillPolicy);
        const real = known.filter((ratio) => ratio !== "auto");
        if (real.length === 0) {
          expect(region).not.toHaveProperty("ratio");
          return;
        }
        expect(real).toContain(region.ratio);
        const [width = 0, height = 0] = region.ratio!.split(":").map(Number);
        expect(isOtherShape({ width, height }, region.size, fillPolicy)).toBe(
          false,
        );
      }),
    );
  });

  it("takes the nearest of the known proportions", () => {
    expect(nearestRatio(["1:1", "16:9"], 1.7)?.ratio).toBe("16:9");
    expect(nearestRatio(["1:1", "16:9"], 0.4)?.ratio).toBe("1:1");
    expect(nearestRatio(["auto"], 1)).toBeNull();
  });
});
