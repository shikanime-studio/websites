import { anyColor, anyLevel } from "@shikanime-studio/images/testings/plugin";
import * as fc from "fast-check";
import { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { applyColor } from "../src/testings/drawing";
import vignette from "./vignette";

type Color = readonly [number, number, number];

const amount = fc.double({ min: -1, max: 1, noNaN: true });
const shape = { size: anyLevel, softness: anyLevel };

const at = (
  params: Record<string, number>,
  color: Color,
  x: number,
  y: number,
): Color => applyColor(vignette, params, color, d.vec2f(x, y));

describe("vignette", () => {
  it("is the same in every corner, and stronger further out", async () => {
    await fc.assert(
      fc.property(
        fc.record({ amount, ...shape }),
        ...[anyColor, anyLevel, anyLevel, anyLevel],
        (params, color, x, y, part) => {
          const here = at(params, color, x, y);
          for (const [a, b] of [
            [1 - x, y],
            [x, 1 - y],
            [y, x],
          ] as const) {
            at(params, color, a, b).forEach((value, i) => {
              expect(value).toBeCloseTo(here[i]!, 5);
            });
          }
          const inner = at(
            params,
            color,
            0.5 + (x - 0.5) * part,
            0.5 + (y - 0.5) * part,
          );
          here.forEach((value, i) => {
            const change = Math.abs(value - color[i]!);
            const less = Math.abs(inner[i]! - color[i]!);
            expect(change).toBeGreaterThan(less - 1e-5);
            expect(value).toBeGreaterThan(-1e-6);
            expect(value).toBeLessThan(1 + 1e-6);
          });
        },
      ),
    );
  });

  it("darkens one way and lightens the other, and leaves the middle", async () => {
    await fc.assert(
      fc.property(
        anyColor,
        fc.double({ min: 0.05, max: 1, noNaN: true }),
        (color, by) => {
          const [darker, lighter] = [{ amount: -by }, { amount: by }];
          color.forEach((value, i) => {
            expect(at(darker, color, 0, 0)[i]).toBeLessThanOrEqual(
              value + 1e-6,
            );
            expect(at(lighter, color, 0, 0)[i]).toBeGreaterThanOrEqual(
              value - 1e-6,
            );
            expect(at(darker, color, 0.5, 0.5)[i]).toBeCloseTo(value, 6);
            expect(at(lighter, color, 0.5, 0.5)[i]).toBeCloseTo(value, 6);
          });
        },
      ),
    );
  });
});
