import * as fc from "fast-check";
import { expect, it } from "vitest";
import { casters, looks, patternOf, placeOf } from "./danmaku";

it("gives every caster a shape and a colour of their own", () => {
  const all = casters.map((caster) => looks[caster]);
  expect(new Set(all.map(({ shape }) => shape)).size).toBe(casters.length);
  expect(new Set(all.map(({ colour }) => colour)).size).toBe(casters.length);
});

it("keeps every bullet within reach, and gone at the end", async () => {
  await fc.assert(
    fc.property(
      fc.constantFrom(...casters),
      fc.double({ min: 0, max: 1, noNaN: true }),
      fc.integer({ min: 1, max: 4000 }),
      (caster, time, radius) => {
        for (const bullet of patternOf(caster)) {
          const placed = placeOf(bullet, time, radius);
          if (!placed) continue;
          expect(Math.hypot(placed.left, placed.top)).toBeLessThanOrEqual(
            radius * 1.08,
          );
          expect(placed.light).toBeGreaterThanOrEqual(0);
          expect(placed.light).toBeLessThanOrEqual(1);
        }
        expect(
          patternOf(caster).filter((bullet) => placeOf(bullet, 1, radius)),
        ).toEqual([]);
      },
    ),
  );
});
