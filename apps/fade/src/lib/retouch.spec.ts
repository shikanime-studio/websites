import type { ColorReader } from "./retouch";
import type { Point } from "./zoom";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  chooseSource,
  defaultSpot,
  keepOn,
  newSpot,
  patchSpot,
} from "./retouch";

const fraction = fc.double({ min: 0, max: 1, noNaN: true });
const place: fc.Arbitrary<Point> = fc.record({ x: fraction, y: fraction });
const side = fc.integer({ min: 100, max: 9000 });
const photo = fc.record({ width: side, height: side });
const radius = fc.double({ min: 0.005, max: 0.2, noNaN: true });
const gray: ColorReader = () => [90, 90, 90];

describe("keepOn", () => {
  it("leaves all of a spot on the photo, and moves none that is", async () => {
    await fc.assert(
      fc.property(place, radius, photo, (at, size, frame) => {
        const kept = keepOn(at, size, frame);
        const wide = (size * frame.height) / frame.width;
        fc.pre(wide < 0.5);
        expect(kept.x).toBeGreaterThanOrEqual(wide);
        expect(kept.x).toBeLessThanOrEqual(1 - wide);
        expect(kept.y).toBeGreaterThanOrEqual(size);
        expect(kept.y).toBeLessThanOrEqual(1 - size);
        expect(keepOn(kept, size, frame)).toEqual(kept);
      }),
    );
  });
});

describe("chooseSource", () => {
  it("is on the photo, and not on the blemish", async () => {
    const small = fc.double({ min: 0.005, max: 0.05, noNaN: true });
    const long = fc.integer({ min: 1000, max: 2000 });
    const usual = fc.record({ width: long, height: long });
    await fc.assert(
      fc.property(place, small, usual, (at, size, frame) => {
        const from = chooseSource(at, size, frame, gray);
        const kept = keepOn(from, size, frame);
        expect(kept.x).toBeCloseTo(from.x, 9);
        expect(kept.y).toBeCloseTo(from.y, 9);
        const aspect = frame.width / frame.height;
        const apart = Math.hypot((from.x - at.x) * aspect, from.y - at.y);
        expect(apart).toBeGreaterThan(2 * size);
      }),
    );
  });

  it("stays on the side of an edge that the blemish is on", async () => {
    const near = fc.double({ min: 0.2, max: 0.8, noNaN: true });
    await fc.assert(
      fc.property(near, near, fc.boolean(), (x, y, isLeft) => {
        const frame = { width: 1000, height: 1000 };
        const size = 0.02;
        // Dark on one side of a line that just misses the blemish.
        const line = isLeft ? x + size * 1.5 : x - size * 1.5;
        const halves: ColorReader = (at) =>
          at.x < line ? [20, 20, 20] : [220, 220, 220];
        const from = chooseSource({ x, y }, size, frame, halves);
        expect(from.x < line).toBe(isLeft);
      }),
    );
  });
});

describe("patchSpot", () => {
  it("changes that spot only, and keeps its source on the photo", async () => {
    const places = fc.array(place, { minLength: 1, maxLength: 5 });
    const pick = fc.nat(4);
    await fc.assert(
      fc.property(places, pick, place, photo, (list, at, to, frame) => {
        const index = at % list.length;
        const spots = list.map((one) => newSpot(one, defaultSpot, frame, gray));
        const patch = { fromX: to.x, fromY: to.y };
        const next = patchSpot(spots, index, patch, frame);
        const kept = keepOn(to, defaultSpot.size, frame);
        next.forEach((spot, i) => {
          const source = { fromX: kept.x, fromY: kept.y };
          expect(spot).toEqual(
            i === index ? { ...spots[i], ...source } : spots[i],
          );
        });
      }),
    );
  });
});
