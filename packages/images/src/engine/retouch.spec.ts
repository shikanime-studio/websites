import type { Spot } from "./overlay";
import * as fc from "fast-check";
import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { frameUvOf } from "./framing";
import { frameCrop } from "./plugins/crop";
import {
  createHealer,
  placeSpot,
  spotFragment,
  spotVertex,
  storedPlaceOf,
} from "./retouch";

const fraction = fc.double({ min: 0, max: 1, noNaN: true });
const level = fc.double({ min: -1, max: 1, noNaN: true });
const color = fc.tuple(level, level, level);
const inside = fc
  .tuple(fc.double({ min: 0, max: 0.8, noNaN: true }), fraction)
  .map(([r, turn]) =>
    d.vec2f(r * Math.cos(turn * 7), r * Math.sin(turn * 7)),
  );

describe("createHealer", () => {
  it("adds what the edges differ by when that is the same all around", async () => {
    await fc.assert(
      fc.property(color, inside, (change, place) => {
        const added = createHealer(() => d.vec3f(...change))(0, place);
        change.forEach((value, i) => {
          expect(added[i as 0 | 1 | 2]).toBeCloseTo(value, 4);
        });
      }),
    );
  });

  it("goes on evenly with light that falls off across the spot", async () => {
    // The kernel is exact for any slope, given enough places on the edge.
    await fc.assert(
      fc.property(level, level, level, inside, (base, right, down, place) => {
        const slope = (at: d.v2f) => base + right * at.x + down * at.y;
        const heal = createHealer((_, edge) => d.vec3f(slope(edge)));
        expect(Math.abs(heal(0, place).x - slope(place))).toBeLessThan(0.01);
      }),
    );
  });

  it("stays between the least and the most of the edge", async () => {
    await fc.assert(
      fc.property(
        fc.array(level, { minLength: 32, maxLength: 32 }),
        inside,
        (edge, place) => {
          let next = 0;
          const heal = createHealer(() => d.vec3f(edge[next++]!));
          const { x } = heal(0, place);
          expect(x).toBeGreaterThanOrEqual(Math.min(...edge) - 1e-5);
          expect(x).toBeLessThanOrEqual(Math.max(...edge) + 1e-5);
        },
      ),
    );
  });
});

const side = fc.integer({ min: 50, max: 9000 });
const photos = fc.record({ width: side, height: side });
const cut = fc.double({ min: 0, max: 0.4, noNaN: true });
const crops = fc.record({
  ...{ left: cut, top: cut, right: cut, bottom: cut },
  angle: fc.double({ min: -45, max: 45, noNaN: true }),
  ...{ turns: fc.nat(3), mirrored: fc.nat(1) },
});

describe("frameUvOf", () => {
  it("undoes how a frame shows the photo", async () => {
    await fc.assert(
      fc.property(photos, crops, fraction, fraction, (photo, crop, u, v) => {
        const framing = frameCrop(photo, crop);
        const { x, y, center } = framing;
        const [across, down] = [u - 0.5, v - 0.5];
        const [backU, backV] = frameUvOf(framing, [
          x[0] * across + x[1] * down + center[0],
          y[0] * across + y[1] * down + center[1],
        ]);
        expect(backU).toBeCloseTo(u, 6);
        expect(backV).toBeCloseTo(v, 6);
      }),
    );
  });
});

describe("placeSpot", () => {
  const spots: fc.Arbitrary<Spot> = fc.record({
    ...{ x: fraction, y: fraction, fromX: fraction, fromY: fraction },
    size: fc.double({ min: 0.005, max: 0.2, noNaN: true }),
    clone: fc.boolean(),
  });

  it("is a circle of the size asked for, however the photo lies", async () => {
    const turns = fc.nat(3);
    // A crop has whole pixels, which is a lot of a small photo.
    const length = fc.integer({ min: 2000, max: 9000 });
    const photos = fc.record({ width: length, height: length });
    await fc.assert(
      fc.property(photos, crops, spots, turns, (photo, crop, spot, turned) => {
        const framing = frameCrop(photo, crop);
        const place = placeSpot(spot, framing, photo, turned);
        const radius = spot.size * photo.height;
        const { width, height } = framing.size;
        const stored =
          turned % 2 === 0
            ? photo
            : { width: photo.height, height: photo.width };
        for (const [across, down, size] of [
          [place.across, place.down, { width, height }],
          [place.right, place.below, stored],
        ] as const) {
          const [a, b] = [across, down].map(
            ({ x, y }) => [x * size.width, y * size.height] as const,
          ) as [readonly [number, number], readonly [number, number]];
          // Two radii of the same length, a right angle apart.
          expect(Math.abs(Math.hypot(...a) / radius - 1)).toBeLessThan(0.01);
          expect(Math.abs(Math.hypot(...b) / radius - 1)).toBeLessThan(0.01);
          const dot = (a[0] * b[0] + a[1] * b[1]) / radius ** 2;
          expect(Math.abs(dot)).toBeLessThan(0.01);
        }
      }),
    );
  });

  it("turns a photo by quarters, four of which are none", async () => {
    await fc.assert(
      fc.property(fraction, fraction, fc.nat(3), (x, y, turned) => {
        const once = storedPlaceOf(turned, [x, y]);
        const [backX, backY] = storedPlaceOf(4 - turned, once);
        expect(backX).toBeCloseTo(x, 6);
        expect(backY).toBeCloseTo(y, 6);
      }),
    );
  });

  it("compiles to shaders", () => {
    const wgsl = tgpu.resolve([spotVertex, spotFragment]);
    expect(wgsl).toContain("fn spotVertex");
    expect(wgsl).toContain("fn spotFragment");
  });
});
