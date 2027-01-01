import type { CurveControl } from "@shikanime-studio/images";
import { mixer, paramValues, saturation } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { levelCurve, levelOf } from "./level-points";

/** What all curves do is in `plot-points.spec.ts`. */

const defaults = { ...paramValues(mixer, {}), ...paramValues(saturation, {}) };
const controls = [mixer, saturation].flatMap(({ controls: own = [] }) =>
  own.filter((control): control is CurveControl => control.kind === "curve"),
);
const control = fc.constantFrom(...controls);
const share = fc.integer({ min: 0, max: 100 }).map((value) => value / 100);

describe("levelCurve", () => {
  it("starts halfway up, with a point for each slider", () => {
    for (const one of controls) {
      const { points } = levelCurve(one, defaults);
      expect(points.map(({ kind, param, y }) => [kind, param, y])).toEqual(
        one.points.map(({ param }) => ["fixed", param, 0.5]),
      );
    }
  });

  it("moves a fixed point as its slider, and across up to the next", async () => {
    await fc.assert(
      fc.property(control, fc.nat(4), share, share, (one, slot, x, y) => {
        const { param, place } = one.points[slot]!;
        const before = levelCurve(one, defaults);
        const changes = before.move(slot, { x, y });
        expect(Object.keys(changes).sort()).toEqual([param, place].sort());
        expect(changes[param]).toBe(levelOf(y));
        const { points } = levelCurve(one, { ...defaults, ...changes });
        const [low, high] = [points[slot - 1], points[slot + 1]];
        const { x: at } = points[slot]!;
        expect(at).toBeGreaterThan(low?.x ?? -1);
        expect(at).toBeLessThan(high?.x ?? 2);
        const isFree = x > (low?.x ?? 0) + 0.03 && x < (high?.x ?? 0.98) - 0.03;
        // Close to where it was at first, it goes back there.
        if (isFree) expect(Math.abs(at - x)).toBeLessThanOrEqual(0.02);
      }),
    );
  });

  it("changes nothing by a point that is only added", async () => {
    await fc.assert(
      fc.property(control, share, share, (one, x, elsewhere) => {
        const added = levelCurve(one, defaults).add(x);
        const { at } = levelCurve(one, { ...defaults, ...added?.changes });
        expect(at(elsewhere)).toBe(0.5);
      }),
    );
  });
});

describe("levelOf", () => {
  it("goes from the least at the bottom to the most at the top", async () => {
    await fc.assert(
      fc.property(share, share, (a, b) => {
        expect([levelOf(0), levelOf(0.5), levelOf(1)]).toEqual([-1, 0, 1]);
        const [low, high] = [Math.min(a, b), Math.max(a, b)];
        expect(levelOf(high)).toBeGreaterThanOrEqual(levelOf(low));
      }),
    );
  });
});
