import * as fc from "fast-check";
import { d } from "typegpu";
import { describe, expect, it } from "vitest";
import {
  anyColor,
  anyLevel,
  pictureOf,
  toolsOn,
} from "../src/testings/drawing";
import grain, { grainAt, strengthOf, widthOf } from "./grain";

const place = fc.double({ min: 0, max: 2400, noNaN: true });
const signed = fc.double({ min: -1, max: 1, noNaN: true });

describe("grainAt", () => {
  it("stays in its range, and changes little over a short way", async () => {
    await fc.assert(
      fc.property(place, place, anyLevel, signed, (x, y, roughness, step) => {
        const here = grainAt(d.vec2f(x, y), roughness);
        expect(Math.abs(here)).toBeLessThanOrEqual(1);
        const near = grainAt(d.vec2f(x + step / 100, y), roughness);
        expect(Math.abs(near - here)).toBeLessThan(0.1);
      }),
    );
  });

  it("neither darkens nor lightens, and no two rows are alike", () => {
    for (const roughness of [0, 0.5, 1]) {
      const side = 45;
      const rows = Array.from({ length: side }, (_, y) =>
        Array.from({ length: side }, (_, x) =>
          grainAt(d.vec2f(x * 1.37 + 900, y * 1.37 + 40), roughness),
        ),
      );
      const all = rows.flat();
      const mean = all.reduce((sum, value) => sum + value, 0) / all.length;
      expect(Math.abs(mean)).toBeLessThan(0.05);
      const variance =
        all.reduce((sum, value) => sum + value ** 2, 0) / all.length;
      expect(variance).toBeGreaterThan(0.01);
      for (const apart of [1, 2, 7, 20]) {
        const alike = rows
          .slice(apart)
          .flatMap((row, y) => row.map((value, x) => value * rows[y]![x]!));
        const together = alike.reduce((sum, value) => sum + value, 0);
        expect(together / alike.length / variance).toBeLessThan(0.5);
      }
    }
  });
});

describe("widthOf and strengthOf", () => {
  const unit = fc.double({ min: 0.1, max: 12, noNaN: true });

  it("cover as much of the photo at any scale, and are faint from afar", async () => {
    await fc.assert(
      fc.property(
        ...[anyLevel, anyLevel, unit, unit],
        (amount, size, one, other) => {
          const [low, high] = [one, other]
            .sort((a, b) => a - b)
            .map((unit) => ({ unit, width: widthOf(size, unit) }));
          expect(low!.width / low!.unit).toBeCloseTo(
            high!.width / high!.unit,
            8,
          );
          const faint = strengthOf(amount, low!.width);
          const strong = strengthOf(amount, high!.width);
          expect(faint).toBeLessThanOrEqual(strong + 1e-9);
          expect(strong).toBeLessThanOrEqual(amount);
        },
      ),
    );
  });

  it("are wider with a larger size", async () => {
    await fc.assert(
      fc.property(anyLevel, anyLevel, unit, (one, other, unit) => {
        const [small, large] = [one, other].sort((a, b) => a - b);
        expect(widthOf(small!, unit)).toBeLessThanOrEqual(
          widthOf(large!, unit) + 1e-9,
        );
      }),
    );
  });
});

describe("grain", () => {
  const anySliders = fc.record({
    ...{ amount: anyLevel, size: anyLevel, roughness: anyLevel },
  });
  const anyAt = fc
    .tuple(fc.nat({ max: 10 }), fc.nat({ max: 10 }))
    .map(([x, y]) => d.vec2f(x + 0.5, y + 0.5));
  const grained = (
    color: d.v3f,
    sliders: typeof anySliders extends fc.Arbitrary<infer S> ? S : never,
    at: d.v2f,
  ) =>
    grain.pixel({ ...toolsOn(pictureOf(() => color)), sliders, passes: {} })(
      at,
    );

  it("changes all channels by the same, and black and white not at all", async () => {
    await fc.assert(
      fc.property(anyColor, anySliders, anyAt, (color, sliders, at) => {
        const after = grained(color, sliders, at);
        const change = [...after.sub(color)];
        // Less only for a channel that has nothing left to lose.
        const most = Math.max(...change.map(Math.abs));
        change.forEach((value, i) => {
          if (after[i]! > 0) expect(Math.abs(value)).toBeCloseTo(most, 5);
        });
        expect(Math.min(...after)).toBeGreaterThanOrEqual(0);
        for (const end of [0, 1]) {
          for (const value of grained(d.vec3f(end), sliders, at)) {
            expect(value).toBeCloseTo(end, 5);
          }
        }
      }),
    );
  });

  it("is off without an amount", async () => {
    await fc.assert(
      fc.property(anyColor, anySliders, anyAt, (color, sliders, at) => {
        const after = grained(color, { ...sliders, amount: 0 }, at);
        expect([...after]).toEqual([...color]);
      }),
    );
  });
});
