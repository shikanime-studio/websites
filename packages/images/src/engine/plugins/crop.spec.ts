import type { Framing } from "../passes/framing";
import type { CropParams } from "./crop";
import * as fc from "fast-check";
import { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { placeIn, toShaderFraming, wholePhoto } from "../passes/framing";
import { frameCrop } from "./crop";

const side = fc.integer({ min: 200, max: 9000 });
const size = fc.record({ width: side, height: side });
const inset = fc.double({ min: 0, max: 1, noNaN: true });
const angle = fc.double({ min: -45, max: 45, noNaN: true });
const turns = fc.nat(3);
const mirrored = fc.nat(1);
const params: fc.Arbitrary<CropParams> = fc.record({
  ...{ left: inset, top: inset, right: inset, bottom: inset },
  ...{ angle, turns, mirrored },
});
const none: CropParams = {
  ...{ left: 0, top: 0, right: 0, bottom: 0 },
  ...{ angle: 0, turns: 0, mirrored: 0 },
};

/** The fraction of the photo that is at a fraction of the frame. */
function look(framing: Framing, u: number, v: number): [number, number] {
  const photo = { width: 1, height: 1 };
  const shader = toShaderFraming(framing, photo, framing.size.width);
  const { uv } = placeIn(shader, d.vec2f(u, v));
  return [uv.x, uv.y];
}
const places = [
  ...[
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
    [0.2, 0.7],
  ],
] as Array<[number, number]>;

function expectSame(a: Framing, b: Framing) {
  expect(a.size).toEqual(b.size);
  for (const [u, v] of places) {
    look(a, u, v).forEach((value, i) => {
      expect(value).toBeCloseTo(look(b, u, v)[i]!, 4);
    });
  }
}

describe("frameCrop", () => {
  it("shows the whole photo by default", async () => {
    await fc.assert(
      fc.property(size, (photo) => {
        expectSame(frameCrop(photo, none), wholePhoto(photo));
      }),
    );
  });

  it("never shows anything outside of the photo", async () => {
    await fc.assert(
      fc.property(size, params, (photo, values) => {
        const framing = frameCrop(photo, values);
        for (const [u, v] of places) {
          for (const at of look(framing, u, v)) {
            expect(at).toBeGreaterThan(-1e-4);
            expect(at).toBeLessThan(1 + 1e-4);
          }
        }
      }),
      { numRuns: 1000 },
    );
  });

  it("neither stretches nor scales: a pixel stays a pixel", async () => {
    await fc.assert(
      fc.property(size, params, (photo, values) => {
        const { x, y, size: framed } = frameCrop(photo, values);
        const across = Math.hypot(x[0] * photo.width, y[0] * photo.height);
        const down = Math.hypot(x[1] * photo.width, y[1] * photo.height);
        // The size is in whole pixels, and at least one.
        expect(Math.abs(across - framed.width)).toBeLessThanOrEqual(1);
        expect(Math.abs(down - framed.height)).toBeLessThanOrEqual(1);
        const dot =
          x[0] * x[1] * photo.width ** 2 + y[0] * y[1] * photo.height ** 2;
        expect(Math.abs(dot) / (across * down)).toBeLessThan(1e-6);
      }),
    );
  });

  it("turns clockwise, mirrors left to right, and cuts what it says", async () => {
    const photo = { width: 300, height: 200 };
    const at = (values: Partial<CropParams>, u: number, v: number) =>
      look(frameCrop(photo, { ...none, ...values }), u, v);
    const close = (a: readonly number[], b: readonly number[]) =>
      a.forEach((value, i) => expect(value).toBeCloseTo(b[i]!, 4));
    await fc.assert(
      fc.property(inset, inset, (u, v) => {
        // What was at the bottom left is now at the top left.
        close(at({ turns: 1 }, u, v), [v, 1 - u]);
        close(at({ mirrored: 1 }, u, v), [1 - u, v]);
        const cut = { left: 0.1, top: 0.2, right: 0.3, bottom: 0.4 };
        close(at(cut, u, v), [0.1 + 0.6 * u, 0.2 + 0.4 * v]);
        // Straightened clockwise: the left of the frame shows what was lower.
        expect(at({ angle: 10 }, 0, 0.5)[1]).toBeGreaterThan(0.5);
      }),
    );
  });
});
