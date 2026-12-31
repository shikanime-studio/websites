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
import { anyColor, anyLevel } from "../../testings/plugin";
import { luma } from "../color-math";
import { createKernelShader } from "../kernel-plugin";
import { createNoiseKernel } from "./noise";

const few = { numRuns: 40 };
const bright = (color: Color) => luma(d.vec3f(...color));
const apply = (picture: readonly Color[], light: number, color: number) =>
  applyKernel(createNoiseKernel, picture, [light, color, 2]);
const strength = fc.double({ min: 0, max: 0.3, noNaN: true });

describe("createNoiseKernel", () => {
  it("answers with a brightness that is in the picture, and a flat one as it is", async () => {
    await fc.assert(
      fc.property(
        anyPicture,
        anyColor,
        strength,
        strength,
        (picture, flat, a, b) => {
          const result = bright(apply(picture, a, b));
          const all = picture.map(bright);
          expect(result).toBeGreaterThan(Math.min(...all) - 1e-4);
          expect(result).toBeLessThan(Math.max(...all) + 1e-4);

          const same = apply(
            picture.map(() => flat),
            a,
            b,
          );
          same.forEach((value, i) => expect(value).toBeCloseTo(flat[i]!, 4));
        },
      ),
      few,
    );
  });

  it("keeps the brightness when only color is asked for", async () => {
    await fc.assert(
      fc.property(anyPicture, strength, (picture, color) => {
        expect(bright(apply(picture, 0, color))).toBeCloseTo(
          bright(middleOf(picture)),
          2,
        );
      }),
      few,
    );
  });

  it("brings noise closer to what it lies on, and leaves an edge", async () => {
    const speck = fc.double({ min: -0.03, max: 0.03, noNaN: true });
    const specks = fc.array(speck, {
      minLength: PictureSide ** 2,
      maxLength: PictureSide ** 2,
    });
    await fc.assert(
      fc.property(specks, anyLevel, (noise, level) => {
        const middle = Math.floor(noise.length / 2);
        const dark = 0.05 + level * 0.1;
        // A dark half with the pixel in it, next to a light one.
        const picture = noise.map((by, i): Color => {
          const base = i % PictureSide <= PictureSide / 2 ? dark : 0.9;
          const value = base + (i === middle ? 0.04 : by);
          return [value, value, value];
        });
        const after = apply(picture, 0.1, 0)[0];
        expect(Math.abs(after - dark)).toBeLessThan(0.035);
      }),
      few,
    );
  });

  it("compiles to a shader", () => {
    const shader = createKernelShader(createNoiseKernel);
    expect(tgpu.resolve([shader])).toContain("textureLoad");
  });
});
