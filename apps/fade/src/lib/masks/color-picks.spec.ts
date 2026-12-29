import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { colorsNear } from "./color-picks";

const Size = { width: 16, height: 9 };
/** Every pixel is known by its color: its column and its row. */
const data = new Uint8ClampedArray(
  Array.from({ length: Size.width * Size.height }, (_, i) => [
    i % Size.width,
    Math.floor(i / Size.width),
    ...[0, 255],
  ]).flat(),
);
const share = fc.double({ min: 0, max: 1, noNaN: true, maxExcluded: true });
const place = fc.record({ x: share, y: share });
const pixelsAt = (places: Parameters<typeof colorsNear>[2]) =>
  colorsNear(data, Size, places).map(([column, row]) => [
    Math.round(column * 255),
    Math.round(row * 255),
  ]);

describe("colorsNear", () => {
  it("has the pixel that is pointed at, and only those that touch it", async () => {
    await fc.assert(
      fc.property(place, (at) => {
        const [column, row] = [
          Math.floor(at.x * Size.width),
          Math.floor(at.y * Size.height),
        ];
        const pixels = pixelsAt([at]);
        expect(pixels).toContainEqual([column, row]);
        for (const [x, y] of pixels) {
          expect(Math.abs(x! - column)).toBeLessThanOrEqual(1);
          expect(Math.abs(y! - row)).toBeLessThanOrEqual(1);
        }
      }),
    );
  });

  it("has every pixel once, with both ends of any stroke", async () => {
    await fc.assert(
      fc.property(
        fc.array(place, { minLength: 1, maxLength: 200 }),
        (stroke) => {
          const pixels = pixelsAt(stroke);
          expect(new Set(pixels.map(String)).size).toBe(pixels.length);
          for (const end of [stroke[0]!, stroke.at(-1)!]) {
            expect(pixels).toEqual(expect.arrayContaining(pixelsAt([end])));
          }
        },
      ),
    );
  });

  it("has nothing beside the picture", async () => {
    const outside = fc.constantFrom(-0.5, -0.001, 1, 1.5);
    await fc.assert(
      fc.property(outside, share, (x, y) => {
        expect(
          pixelsAt([
            { x, y },
            { x: y, y: x },
          ]),
        ).toEqual([]);
      }),
    );
  });
});
