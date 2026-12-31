import * as fc from "fast-check";
import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { anyColor, anyLevel } from "../../testings/plugin";
import { addGrain, grainAt, grainFragment, grainOf } from "./grain";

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

describe("addGrain", () => {
  it("changes all channels by the same, and black and white not at all", async () => {
    await fc.assert(
      fc.property(anyColor, signed, (color, by) => {
        const after = [...addGrain(d.vec3f(...color), by)];
        const change = after.map((value, i) => value - color[i]!);
        const most = by < 0 ? Math.min(...change) : Math.max(...change);
        change.forEach((value, i) => {
          // Less only for a channel that has nothing left to lose.
          if (after[i]! > 0) expect(value).toBeCloseTo(most, 5);
          expect(value * by).toBeGreaterThanOrEqual(-1e-6);
        });
        expect(Math.min(...after)).toBeGreaterThanOrEqual(0);
        for (const end of [0, 1]) {
          for (const value of addGrain(d.vec3f(end), by)) {
            expect(value).toBeCloseTo(end, 5);
          }
        }
      }),
    );
  });
});

describe("grainOf", () => {
  const longest = fc.integer({ min: 100, max: 12000 });

  it("covers as much of the photo at any scale, and is faint from afar", async () => {
    await fc.assert(
      fc.property(
        anyLevel,
        anyLevel,
        longest,
        longest,
        (amount, size, a, b) => {
          const [one, other] = [a, b].map((side) =>
            grainOf({ amount, size }, side),
          );
          expect(one!.width / a).toBeCloseTo(other!.width / b, 8);
          const [low, high] = a < b ? [one!, other!] : [other!, one!];
          expect(low.strength).toBeLessThanOrEqual(high.strength + 1e-9);
          expect(high.strength).toBeLessThanOrEqual(amount);
        },
      ),
    );
  });

  it("is off without an amount, and wider with a larger size", async () => {
    await fc.assert(
      fc.property(anyLevel, anyLevel, longest, (size, other, side) => {
        expect(grainOf({ amount: 0, size }, side).strength).toBe(0);
        const [small, large] = [size, other].sort((a, b) => a - b);
        expect(
          grainOf({ amount: 1, size: small! }, side).width,
        ).toBeLessThanOrEqual(
          grainOf({ amount: 1, size: large! }, side).width + 1e-9,
        );
      }),
    );
  });
});

describe("grain", () => {
  it("compiles to a shader", () => {
    expect(tgpu.resolve([grainFragment])).toContain("fn grainFragment");
  });
});
