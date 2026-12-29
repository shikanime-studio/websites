import type { Point } from "../photos/zoom";
import { frameCrop } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  continueStroke,
  defaultBrush,
  photoPlaceOf,
  startStroke,
} from "./brush";

const fraction = fc.double({ min: 0, max: 1, noNaN: true });
const place: fc.Arbitrary<Point> = fc.record({ x: fraction, y: fraction });
const side = fc.integer({ min: 10, max: 9000 });
const photo = fc.record({ width: side, height: side });
const brush = fc.record({
  erase: fc.boolean(),
  size: fc.double({ min: 0.005, max: 0.3, noNaN: true }),
  softness: fraction,
});
const empty = { kind: "brush", strokes: [], inverted: false } as const;

describe("photoPlaceOf", () => {
  it("finds the corners of the photo in any turn of it", async () => {
    await fc.assert(
      fc.property(photo, fc.nat(3), fc.nat(1), (size, turns, mirrored) => {
        const none = { left: 0, top: 0, right: 0, bottom: 0, angle: 0 };
        const framing = frameCrop(size, { ...none, turns, mirrored });
        const corners = [
          [0, 0],
          [0, 1],
          [1, 0],
          [1, 1],
        ] as const;
        const found = corners.map(([x, y]) => {
          const at = photoPlaceOf(framing, { x, y });
          return `${Math.abs(Math.round(at.x))},${Math.abs(Math.round(at.y))}`;
        });
        expect(found.sort()).toEqual(corners.map(String).sort());
      }),
    );
  });

  it("stays within what a crop leaves", async () => {
    const cut = fc.double({ min: 0, max: 0.4, noNaN: true });
    const cuts = fc.record({ left: cut, top: cut, right: cut, bottom: cut });
    await fc.assert(
      fc.property(photo, cuts, place, (size, sides, at) => {
        const rest = { angle: 0, turns: 0, mirrored: 0 };
        const { x, y } = photoPlaceOf(
          frameCrop(size, { ...sides, ...rest }),
          at,
        );
        const across = sides.left + at.x * (1 - sides.left - sides.right);
        const down = sides.top + at.y * (1 - sides.top - sides.bottom);
        expect(x).toBeCloseTo(across, 6);
        expect(y).toBeCloseTo(down, 6);
      }),
    );
  });
});

describe("a stroke", () => {
  it("goes near every place, with no two points close together", async () => {
    const path = fc.array(place, { maxLength: 30 });
    await fc.assert(
      fc.property(brush, photo, place, path, (tool, size, start, places) => {
        const aspect = size.width / size.height;
        const mask = continueStroke(
          startStroke(empty, tool, start),
          places,
          size,
        );
        const [stroke] = mask.strokes;
        expect(mask.strokes).toHaveLength(1);
        expect(stroke).toMatchObject(tool);
        const points = Array.from(
          { length: stroke!.points.length / 2 },
          (_, i) => ({
            x: stroke!.points[i * 2]!,
            y: stroke!.points[i * 2 + 1]!,
          }),
        );
        const apart = (a: Point, b: Point) =>
          Math.hypot((a.x - b.x) * aspect, a.y - b.y);
        // Rounding moves a point by less than this.
        const slack = 1e-5 * (aspect + 1);
        for (const at of [start, ...places]) {
          const nearest = Math.min(...points.map((point) => apart(point, at)));
          expect(nearest).toBeLessThanOrEqual(tool.size * 0.15 + slack);
        }
        points.slice(1).forEach((point, i) => {
          expect(apart(point, points[i]!)).toBeGreaterThanOrEqual(
            tool.size * 0.15 - slack,
          );
        });
      }),
    );
  });

  it("goes on where it was, whichever way its places arrive", async () => {
    const path = fc.array(place, { maxLength: 12 });
    await fc.assert(
      fc.property(photo, place, path, path, (size, start, one, two) => {
        const begun = startStroke(empty, defaultBrush, start);
        const steps = continueStroke(
          continueStroke(begun, one, size),
          two,
          size,
        );
        expect(steps).toEqual(continueStroke(begun, [...one, ...two], size));
        expect(continueStroke(empty, one, size)).toEqual(empty);
      }),
    );
  });
});
