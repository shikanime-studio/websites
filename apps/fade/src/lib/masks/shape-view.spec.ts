import type { Point } from "../photos/zoom";
import type { ShapeView } from "./shape-view";
import { frameCrop } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { photoPlaceOf } from "./brush";
import { beyond, inFrame, onScreen } from "./shape-view";

const fraction = fc.double({ min: 0, max: 1, noNaN: true });
const place: fc.Arbitrary<Point> = fc.record({ x: fraction, y: fraction });
const cut = fc.double({ min: 0, max: 0.4, noNaN: true });
const side = fc.integer({ min: 100, max: 9000 });
const crop = fc.record({
  ...{ left: cut, top: cut, right: cut, bottom: cut },
  angle: fc.double({ min: -45, max: 45, noNaN: true }),
  turns: fc.nat(3),
  mirrored: fc.nat(1),
});

describe("inFrame", () => {
  it("finds what the pointer is on, however the photo is cut and turned", async () => {
    await fc.assert(
      fc.property(side, side, crop, place, (width, height, cuts, at) => {
        const framing = frameCrop({ width, height }, cuts);
        const drawn = { width: 300, height: 200 };
        const aspect = width / height;
        const view: ShapeView = { framing, aspect, drawn, ratio: 1 };
        const found = photoPlaceOf(framing, at);
        const back = inFrame(view, found);
        expect(back.x).toBeCloseTo(at.x, 6);
        expect(back.y).toBeCloseTo(at.y, 6);
        const seen = onScreen(view, found);
        expect(seen.x).toBeCloseTo(at.x * drawn.width, 3);
        expect(seen.y).toBeCloseTo(at.y * drawn.height, 3);
      }),
    );
  });
});

describe("beyond", () => {
  it("is that far away, on the same line", async () => {
    const length = fc.double({ min: 1, max: 100, noNaN: true });
    await fc.assert(
      fc.property(place, place, length, (from, to, by) => {
        const at = beyond(from, to, by);
        const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
        expect(apart(to, at)).toBeCloseTo(by, 6);
        expect(apart(from, at)).toBeCloseTo(apart(from, to) + by, 6);
      }),
      { examples: [[{ x: 0, y: 0 }, { x: Number.MIN_VALUE, y: 0 }, 1]] },
    );
  });
});
