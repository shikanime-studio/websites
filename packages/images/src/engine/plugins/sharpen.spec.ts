import type { Color } from "../../testings/kernel";
import * as fc from "fast-check";
import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import {
  anyPicture,
  applyKernel,
  middleOf,
  PictureSide,
} from "../../testings/kernel";
import { anyColor } from "../../testings/plugin";
import { luma } from "../color-math";
import { createKernelShader } from "../kernel-plugin";
import { createSharpenKernel } from "./sharpen";

const few = { numRuns: 40 };
const amount = fc.double({ min: 0.1, max: 2, noNaN: true });
const radius = fc.double({ min: 0.5, max: 2.5, noNaN: true });
const masking = fc.double({ min: 0, max: 0.1, noNaN: true });
const settings = fc.tuple(amount, radius, masking);
const bright = (color: Color) => luma(d.vec3f(...color));

describe("createSharpenKernel", () => {
  it("leaves flat areas and slopes alone", async () => {
    const slope = fc.double({ min: -0.03, max: 0.03, noNaN: true });
    await fc.assert(
      fc.property(
        anyColor,
        slope,
        slope,
        settings,
        (color, across, down, how) => {
          const picture = Array.from({ length: PictureSide ** 2 }, (_, i) => {
            const more =
              (i % PictureSide) * across + Math.floor(i / PictureSide) * down;
            return color.map((value) => value + more) as unknown as Color;
          });
          const middle = middleOf(picture);
          applyKernel(createSharpenKernel, picture, how).forEach((value, i) => {
            expect(value).toBeCloseTo(middle[i]!, 4);
          });
        },
      ),
      few,
    );
  });

  it("moves all channels by the same, and less when only edges count", async () => {
    await fc.assert(
      fc.property(anyPicture, settings, (picture, [by, wide, mask]) => {
        const before = middleOf(picture);
        const moved = [0, mask].map((edges) =>
          applyKernel(createSharpenKernel, picture, [by, wide, edges]).map(
            (value, i) => value - before[i]!,
          ),
        );
        for (const move of moved) {
          expect(Math.max(...move) - Math.min(...move)).toBeLessThan(1e-5);
        }
        expect(Math.abs(moved[1]![0]!)).toBeLessThanOrEqual(
          Math.abs(moved[0]![0]!) + 1e-5,
        );
      }),
      few,
    );
  });

  it("makes a dot stand out more", async () => {
    await fc.assert(
      fc.property(anyColor, anyColor, settings, (dot, around, [by, wide]) => {
        const picture = Array.from({ length: PictureSide ** 2 }, (_, i) =>
          i === Math.floor(PictureSide ** 2 / 2) ? dot : around,
        );
        const after = applyKernel(createSharpenKernel, picture, [by, wide, 0]);
        const apart = bright(dot) - bright(around);
        const now = bright(after) - bright(around);
        expect(now * Math.sign(apart)).toBeGreaterThanOrEqual(
          Math.abs(apart) - 1e-5,
        );
      }),
      few,
    );
  });

  it("compiles to a shader", () => {
    const shader = createKernelShader(createSharpenKernel);
    expect(tgpu.resolve([shader])).toContain("textureLoad");
  });
});
