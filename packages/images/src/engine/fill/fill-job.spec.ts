import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { clampArea, scaleSize } from "../part";
import { fillOf, marksFor, viewFor } from "./fill-job";
import { CellStep, Pixel } from "./level";

const within = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true });
const side = fc.integer({ min: 300, max: 9000 });
const photos = fc.record({ width: side, height: side });
const step = within(-0.3, 0.3);
const shapes = fc
  .record({
    ...{ x: within(0, 1), y: within(0, 1), size: within(0.005, 0.2) },
    path: fc.array(fc.tuple(step, step), { maxLength: 5 }),
  })
  .map(({ path, ...shape }) => ({
    ...shape,
    ...(path.length > 0 && { path: path.flat() }),
  }));

const drawnOf = (
  shape: Parameters<typeof viewFor>[0],
  photo: Parameters<typeof viewFor>[1],
) => {
  const view = viewFor(shape, photo);
  const whole = scaleSize(photo, view.scale);
  return { view, whole, area: clampArea(view, whole) };
};

describe("viewFor", () => {
  it("is of a size that can be searched, and never larger than the photo", async () => {
    await fc.assert(
      fc.property(shapes, photos, (shape, photo) => {
        const { view, area, whole } = drawnOf(shape, photo);
        expect(view.scale).toBeLessThanOrEqual(1);
        expect(Math.max(area.width, area.height)).toBeLessThanOrEqual(770);
        expect(area.left + area.width).toBeLessThanOrEqual(whole.width);
        expect(area.top + area.height).toBeLessThanOrEqual(whole.height);
      }),
    );
  });

  it("has all of what was painted on the photo in it", async () => {
    await fc.assert(
      fc.property(shapes, photos, (shape, photo) => {
        const { area, whole } = drawnOf(shape, photo);
        const path = shape.path ?? [];
        const places = [
          [shape.x, shape.y] as const,
          ...Array.from(
            { length: path.length / 2 },
            (_, i) =>
              [shape.x + path[i * 2]!, shape.y + path[i * 2 + 1]!] as const,
          ),
        ];
        for (const [x, y] of places) {
          if (Math.min(x, y) < 0 || Math.max(x, y) > 1) continue;
          const across = x * whole.width - area.left;
          const down = y * whole.height - area.top;
          expect(across).toBeGreaterThanOrEqual(-1);
          expect(across).toBeLessThanOrEqual(area.width + 1);
          expect(down).toBeGreaterThanOrEqual(-1);
          expect(down).toBeLessThanOrEqual(area.height + 1);
        }
      }),
    );
  });
});

describe("marksFor", { timeout: 60_000 }, () => {
  it("tells the hole from what was healed, and both from the rest", async () => {
    const round = fc.record({
      ...{ x: within(0, 1), y: within(0, 1), size: within(0.02, 0.1) },
    });
    await fc.assert(
      fc.property(round, fc.array(round, { maxLength: 3 }), (hole, healed) => {
        const whole = { width: 90, height: 60 };
        const area = { left: 10, top: 5, width: 70, height: 50 };
        const marks = marksFor(hole, healed, { area, whole });
        marks.forEach((mark, at) => {
          const x = (at % area.width) + area.left + 0.5;
          const y = Math.floor(at / area.width) + area.top + 0.5;
          const isIn = (shape: typeof hole, more: number) =>
            Math.hypot(x - shape.x * 90, y - shape.y * 60) <
            shape.size * 60 + more;
          if (isIn(hole, 0.9)) expect(mark).toBe(Pixel.hole);
          // Right on the edge it can be either.
          if (isIn(hole, 1.1)) return;
          expect(mark).not.toBe(Pixel.hole);
          const [least, most] = [0.9, 1.1].map((more) =>
            healed.some((one) => isIn(one, more)),
          );
          if (least === most) {
            expect(mark).toBe(most ? Pixel.barred : Pixel.known);
          }
        });
      }),
    );
  });
});

describe("fillOf", () => {
  it("says where the squares are on a photo of any size", async () => {
    await fc.assert(
      fc.property(shapes, photos, (shape, photo) => {
        const drawn = drawnOf(shape, photo);
        const { left, top, step } = fillOf([], drawn);
        const { area, whole } = drawn;
        expect(left * whole.height).toBeCloseTo(area.left + 0.5, 6);
        expect(top * whole.height).toBeCloseTo(area.top + 0.5, 6);
        expect(step * whole.height).toBeCloseTo(CellStep, 6);
      }),
    );
  });
});
