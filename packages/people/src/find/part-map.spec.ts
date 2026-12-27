import type { PartGrids } from "./part-map";
import { Full, PhotoParts } from "@shikanime-studio/images/people";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { emptyMap, layOver, mapSizeOf, toBytes, Whole } from "./part-map";

const side = fc.integer({ min: 1, max: 12 });
const fraction = fc.double({ min: 0, max: 1, noNaN: true });
const area = fc
  .tuple(fraction, fraction, fraction, fraction)
  .map(([left, top, across, down]) => ({
    ...{ left: left * 0.9, top: top * 0.9 },
    width: 0.05 + across * (0.95 - left * 0.9),
    height: 0.05 + down * (0.95 - top * 0.9),
  }));

/** Grids in which the shares of a place add up to 1. */
const grids: fc.Arbitrary<PartGrids> = fc
  .tuple(side, side)
  .chain(([width, height]) =>
    fc
      .array(
        fc.array(fc.integer({ min: 1, max: 99 }), {
          minLength: PhotoParts.length,
          maxLength: PhotoParts.length,
        }),
        { minLength: width * height, maxLength: width * height },
      )
      .map((places) => {
        const map = emptyMap({ width, height });
        places.forEach((shares, at) => {
          const total = shares.reduce((a, b) => a + b);
          shares.forEach((share, part) => {
            map.shares[part * places.length + at] = share / total;
          });
        });
        return map;
      }),
  );

const totals = ({ width, height, shares }: PartGrids) =>
  Array.from({ length: width * height }, (_, at) =>
    PhotoParts.reduce(
      (sum, _part, part) => sum + shares[part * width * height + at]!,
      0,
    ),
  );

describe("layOver", () => {
  it("keeps shares that add up to 1, and to what is looked at", async () => {
    await fc.assert(
      fc.property(grids, grids, grids, area, (map, whole, look, at) => {
        layOver(map, whole, Whole);
        totals(map).forEach((total) => expect(total).toBeCloseTo(1, 4));
        const before = map.shares.slice();
        layOver(map, look, at);
        totals(map).forEach((total) => expect(total).toBeCloseTo(1, 4));
        // Outside of the area it is as it was.
        map.shares.forEach((share, i) => {
          const x = ((i % map.width) + 0.5) / map.width;
          const row = Math.floor(i / map.width) % map.height;
          const y = (row + 0.5) / map.height;
          const isInside =
            x > at.left &&
            x < at.left + at.width &&
            y > at.top &&
            y < at.top + at.height;
          if (!isInside) expect(share).toBe(before[i]);
        });
      }),
    );
  });

  it("copies a look at the whole photo of the same size", async () => {
    await fc.assert(
      fc.property(grids, (look) => {
        const map = emptyMap(look);
        layOver(map, look, Whole);
        map.shares.forEach((share, i) =>
          expect(share).toBeCloseTo(look.shares[i]!, 5),
        );
      }),
    );
  });
});

describe("toBytes", () => {
  it("adds up to all there is, each as near as whole numbers allow", async () => {
    await fc.assert(
      fc.property(grids, (map) => {
        const bytes = toBytes(map);
        const count = map.width * map.height;
        for (let at = 0; at < count; at++) {
          const shares = PhotoParts.map((_, part) => bytes[part * count + at]!);
          expect(shares.reduce((a, b) => a + b)).toBe(Full);
        }
        bytes.forEach((byte, i) =>
          expect(Math.abs(byte - map.shares[i]! * Full)).toBeLessThan(
            PhotoParts.length,
          ),
        );
      }),
    );
  });
});

describe("mapSizeOf", () => {
  it("has the shape of the photo, and is never larger", async () => {
    const pixels = fc.integer({ min: 1, max: 20_000 });
    await fc.assert(
      fc.property(pixels, pixels, (width, height) => {
        const map = mapSizeOf({ width, height });
        expect(map.width).toBeLessThanOrEqual(width);
        expect(map.height).toBeLessThanOrEqual(height);
        const cell = width / map.width;
        // Off by no more than the rounding of a cell.
        if (Math.min(map.width, map.height) > 1) {
          expect(Math.abs(map.height * cell - height)).toBeLessThanOrEqual(
            cell * (1 + map.height / map.width),
          );
        }
      }),
    );
  });
});
