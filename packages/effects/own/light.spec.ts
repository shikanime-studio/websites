import { anyColor, anyLevel } from "@shikanime-studio/images/testings/plugin";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { applyColor } from "../src/testings/drawing";
import light from "./light";

const gray = (level: number) => [level, level, level] as const;
const run = (params: Record<string, number>, level: number) =>
  applyColor(light, params, gray(level))[0];
const amount = fc.double({ min: -1, max: 1, noNaN: true });

describe("light", () => {
  it("adds exposures up: one stop then another is two", async () => {
    const stops = fc.double({ min: -2, max: 2, noNaN: true });
    await fc.assert(
      fc.property(anyColor, stops, stops, (color, a, b) => {
        const once = applyColor(light, { exposure: a + b }, color);
        const first = applyColor(light, { exposure: a }, color);
        applyColor(light, { exposure: b }, first).forEach((value, i) => {
          expect(value).toBeCloseTo(once[i]!, 4);
        });
      }),
    );
  });

  it("makes everything brighter with exposure, and no gray colored", async () => {
    await fc.assert(
      fc.property(anyLevel, amount, amount, (level, a, b) => {
        const [low, high] = [Math.min(a, b), Math.max(a, b)];
        expect(run({ exposure: low }, level)).toBeLessThanOrEqual(
          run({ exposure: high }, level),
        );
        const all = { exposure: a, contrast: b, highlights: a, blacks: b };
        const [r, g, blue] = applyColor(light, all, gray(level));
        expect(r).toBeCloseTo(g, 5);
        expect(blue).toBeCloseTo(g, 5);
      }),
    );
  });

  it("moves highlights and shadows each on their own half", async () => {
    await fc.assert(
      fc.property(anyLevel, amount, (level, by) => {
        const [idle, active] =
          level < 0.5 ? ["highlights", "shadows"] : ["shadows", "highlights"];
        expect(run({ [idle!]: by }, level)).toBeCloseTo(level, 4);
        const moved = run({ [active!]: by }, level) - level;
        // Never the wrong way.
        expect(moved * by).toBeGreaterThanOrEqual(-1e-6);
      }),
    );
  });

  it("leaves middle gray alone when contrast spreads the rest", async () => {
    await fc.assert(
      fc.property(anyLevel, amount, (level, contrast) => {
        expect(run({ contrast }, 0.5)).toBeCloseTo(0.5, 5);
        expect(run({ contrast }, level) - 0.5).toBeCloseTo(
          (level - 0.5) * (1 + contrast),
          5,
        );
      }),
    );
  });
});
