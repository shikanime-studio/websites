import type { Mask } from "./overlay";
import * as fc from "fast-check";
import { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { everyColor, rangeWeight } from "../passes/color-range";
import { coverageAt, toCoverage } from "./overlay";
import { PeopleParts } from "./people";

const fraction = fc.double({ min: 0, max: 1, noNaN: true });
const shape = { softness: fraction, inverted: fc.boolean() };
const linear = fc.record({
  ...{ kind: fc.constant("linear"), position: fraction, ...shape },
  angle: fc.integer({ min: -180, max: 180 }),
});
const radial = fc.record({
  ...{ kind: fc.constant("radial"), x: fraction, y: fraction, ...shape },
  size: fc.double({ min: 0.05, max: 1, noNaN: true }),
});
const shaped = fc.oneof(linear, radial);
const point = fc.record({
  uv: fc.tuple(fraction, fraction).map(([x, y]) => d.vec2f(x, y)),
  size: fc
    .tuple(fc.integer({ min: 1, max: 9000 }), fc.integer({ min: 1, max: 9000 }))
    .map(([x, y]) => d.vec2f(x, y)),
});

const gray = d.vec3f(0.5);
type At = Parameters<typeof coverageAt>[1];
const amount = (mask: Mask, at: At, opacity = 1) =>
  coverageAt(toCoverage({ modules: {}, mask, opacity }), at, 0, gray);

describe("coverageAt", () => {
  it("is what was found for people, and nothing until then", async () => {
    const people = fc.record({
      kind: fc.constant("people" as const),
      person: fc.option(fc.nat({ max: 7 })),
      parts: fc.subarray([...PeopleParts]),
      inverted: fc.boolean(),
    });
    const layer = fc.option(fc.nat({ max: 9 }));
    await fc.assert(
      fc.property(people, layer, point, fraction, fraction, (...given) => {
        const [mask, layer, at, there, opacity] = given;
        const coverage = toCoverage({ modules: {}, mask, opacity }, layer);
        const share = mask.inverted ? 1 - there : there;
        expect(coverageAt(coverage, at, there, gray)).toBeCloseTo(
          layer === null ? 0 : share * opacity,
          5,
        );
      }),
    );
  });

  it("is what was painted for a brush, and nothing else is", async () => {
    await fc.assert(
      fc.property(
        shaped,
        point,
        fraction,
        fraction,
        (mask, at, painted, by) => {
          const of = (mask: Mask, value: number) =>
            coverageAt(
              toCoverage({ modules: {}, mask, opacity: by }),
              at,
              value,
              gray,
            );
          const brush = {
            kind: "brush",
            strokes: [],
            inverted: false,
          } as const;
          expect(of(brush, painted)).toBeCloseTo(painted * by, 5);
          const inverted = { ...brush, inverted: true };
          expect(of(inverted, painted)).toBeCloseTo((1 - painted) * by, 5);
          expect(of(mask, painted)).toBe(of(mask, 0));
        },
      ),
    );
  });

  it("is the opacity everywhere without a mask", async () => {
    await fc.assert(
      fc.property(point, fraction, (at, opacity) => {
        expect(amount({ kind: "all" }, at, opacity)).toBeCloseTo(opacity, 5);
      }),
    );
  });

  it("goes from nothing to the opacity, which scales it", async () => {
    await fc.assert(
      fc.property(shaped, point, fraction, (mask, at, opacity) => {
        const whole = amount(mask, at);
        expect(whole).toBeGreaterThanOrEqual(0);
        expect(whole).toBeLessThanOrEqual(1);
        expect(amount(mask, at, opacity)).toBeCloseTo(whole * opacity, 5);
      }),
    );
  });

  it("covers, inverted, what it did not cover", async () => {
    await fc.assert(
      fc.property(shaped, point, (mask, at) => {
        const other = { ...mask, inverted: !mask.inverted };
        expect(amount(mask, at) + amount(other, at)).toBeCloseTo(1, 5);
      }),
    );
  });

  it("only fades as a linear mask goes on, half way at its position", async () => {
    await fc.assert(
      fc.property(linear, point, fraction, (mask, { uv, size }, further) => {
        const upright = { ...mask, angle: 0, inverted: false };
        const below = d.vec2f(uv.x, uv.y + further);
        expect(amount(upright, { uv: below, size })).toBeLessThanOrEqual(
          amount(upright, { uv, size }),
        );
        const edge = d.vec2f(uv.x, upright.position);
        if (mask.softness < 0.01) return;
        expect(amount(upright, { uv: edge, size })).toBeCloseTo(0.5, 2);
      }),
    );
  });

  it("is a circle around a radial mask's center, in any frame", async () => {
    await fc.assert(
      fc.property(
        radial,
        point,
        fraction,
        fraction,
        (mask, { size }, turn, r) => {
          const around = { ...mask, inverted: false };
          const at = (angle: number, distance: number) => ({
            size,
            // Distances are measured in image heights.
            uv: d.vec2f(
              mask.x + (Math.cos(angle) * distance * size.y) / size.x,
              mask.y + Math.sin(angle) * distance,
            ),
          });
          const middle = mask.softness < 0.05 ? 0.5 : 1;
          expect(amount(around, at(0, 0))).toBe(1);
          expect(amount(around, at(turn * 7, mask.size * 1.01))).toBe(0);
          // A hard edge is a jump: stay on one side of it.
          const distance = mask.size * r * middle;
          expect(amount(around, at(turn * 7, distance))).toBeCloseTo(
            amount(around, at(0, distance)),
            2,
          );
        },
      ),
    );
  });

  it("is as wide, and turned, as a radial mask says", async () => {
    const stretch = fc.double({ min: 0.1, max: 10, noNaN: true });
    const degrees = fc.integer({ min: -180, max: 180 });
    await fc.assert(
      fc.property(
        radial,
        point,
        stretch,
        degrees,
        fraction,
        fraction,
        (...given) => {
          const [mask, { size }, stretch, angle, turn, r] = given;
          const round = { ...mask, inverted: false, softness: 1 };
          const on = (x: number, y: number) => ({
            size,
            uv: d.vec2f(mask.x + (x * size.y) / size.x, mask.y + y),
          });
          const [x, y] = [Math.cos(turn * 7), Math.sin(turn * 7)].map(
            (part) => part * mask.size * r,
          );
          const [cos, sin] = [Math.cos, Math.sin].map((of) =>
            of((angle * Math.PI) / 180),
          );
          // The same place of the circle, once it is stretched and then turned.
          const wide = x! * stretch;
          const there = on(wide * cos! - y! * sin!, wide * sin! + y! * cos!);
          expect(amount({ ...round, stretch, angle }, there)).toBeCloseTo(
            amount(round, on(x!, y!)),
            2,
          );
        },
      ),
    );
  });

  it("takes only the colors of a range, of what the mask covers", async () => {
    const channel = fraction;
    await fc.assert(
      fc.property(
        shaped,
        point,
        channel,
        channel,
        channel,
        (mask, at, r, g, b) => {
          const range = { ...everyColor, hue: 0.6, hueWidth: 0.3 };
          const overlay = { modules: {}, mask, opacity: 0.5, range };
          const color = d.vec3f(r, g, b);
          const covered = coverageAt(toCoverage(overlay), at, 0, color);
          const share = rangeWeight(range, [r, g, b]);
          expect(covered).toBeCloseTo(amount(mask, at, 0.5) * share, 5);
        },
      ),
    );
  });
});
