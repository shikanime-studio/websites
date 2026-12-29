import * as fc from "fast-check";
import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { XTrans } from "../../codec/raf/raf-fixture";
import {
  colorPass,
  createChromaKernel,
  createDemosaicKernels,
  createSpeckleKernel,
  finishPass,
  greenPass,
} from "./demosaic";

const Size = 18;
/** Pixels closer to the edge have fewer neighbours to go by. */
const Margin = 4;

const Bayer = Array.from(
  { length: 36 },
  (_, i) => (Math.floor(i / 6) % 2) + (i % 2),
);

type Color = readonly [number, number, number];
type Picture = (x: number, y: number) => Color;

const level = fc.double({ min: 0, max: 1, noNaN: true });
const color = fc.tuple(level, level, level);

/** Measure one color per pixel, rebuild the others, and compare. */
function worstError(pattern: readonly number[], picture: Picture): number {
  const colorAt = (x: number, y: number) => pattern[(y % 6) * 6 + (x % 6)]!;
  const sensor = {
    color: colorAt,
    value: (x: number, y: number) => picture(x, y)[colorAt(x, y)]!,
    size: () => d.vec2i(Size, Size),
  };
  const { green } = createDemosaicKernels(sensor);
  const chroma = createChromaKernel(sensor, green);
  let worst = 0;
  for (let y = Margin; y < Size - Margin; y++) {
    for (let x = Margin; x < Size - Margin; x++) {
      const result = chroma(x, y);
      picture(x, y).forEach((value, channel) => {
        worst = Math.max(worst, Math.abs(result[channel]! - value));
      });
    }
  }
  return worst;
}

const few = { numRuns: 15 };

describe.each([
  ["X-Trans", XTrans],
  ["Bayer", Bayer],
])("demosaic of %s", (_name, pattern) => {
  it("rebuilds any flat color exactly", async () => {
    await fc.assert(
      fc.property(color, (flat) => {
        expect(worstError(pattern, () => flat)).toBeLessThan(1e-4);
      }),
      few,
    );
  });

  it("follows a slope in any direction", async () => {
    const slope = fc.double({ min: -0.01, max: 0.01, noNaN: true });
    await fc.assert(
      fc.property(color, slope, slope, ([r, g, b], across, down) => {
        const picture: Picture = (x, y) => {
          // Light is never negative, and the slope may go down.
          const more = 0.4 + x * across + y * down;
          return [r + more, g + more, b + more];
        };
        expect(worstError(pattern, picture)).toBeLessThan(0.02);
      }),
      few,
    );
  });

  it("keeps an upright or level gray edge sharp and gray", async () => {
    const at = fc.integer({ min: Margin + 2, max: Size - Margin - 2 });
    await fc.assert(
      fc.property(
        level,
        level,
        at,
        fc.boolean(),
        (one, other, edge, isLevel) => {
          const picture: Picture = (x, y) => {
            const gray = (isLevel ? y : x) < edge ? one : other;
            return [gray, gray, gray];
          };
          expect(worstError(pattern, picture)).toBeLessThan(
            0.12 * Math.abs(one - other) + 0.002,
          );
        },
      ),
      few,
    );
  });
});

describe("the speckle kernel", () => {
  const brightness = ([r, g, b]: Iterable<number>) => (r! + 2 * g! + b!) / 4;
  const picture = fc.array(color, { minLength: 25, maxLength: 25 });
  const clean = (pixels: readonly Color[]) =>
    createSpeckleKernel((x, y) => d.vec3f(...pixels[(y + 2) * 5 + x + 2]!))(
      0,
      0,
    );

  it("keeps the brightness of any pixel in any surroundings", async () => {
    await fc.assert(
      fc.property(picture, (pixels) => {
        expect(brightness(clean(pixels))).toBeCloseTo(
          brightness(pixels[12]!),
          4,
        );
      }),
    );
  });

  it("never leaves a color stronger than any around it", async () => {
    /** Red and blue against green, for the brightness, as the kernel does. */
    const colorfulness = ([r, g, b]: Color) => {
      const bright = brightness([r, g, b]) + 0.01;
      return [(r - g) / bright, (b - g) / bright] as const;
    };
    // It halves a range of at most 6 eight times.
    const precision = 6 / 2 ** 8 + 1e-4;
    await fc.assert(
      fc.property(picture, (pixels) => {
        const around = pixels.filter((_, i) => i !== 12).map(colorfulness);
        const [r, g, b] = clean(pixels);
        colorfulness([r, g, b]).forEach((value, i) => {
          const all = around.map((difference) => difference[i]!);
          expect(value).toBeGreaterThanOrEqual(Math.min(...all) - precision);
          expect(value).toBeLessThanOrEqual(Math.max(...all) + precision);
        });
      }),
    );
  });
});

describe("the passes", () => {
  it("compile to shaders", () => {
    const wgsl = tgpu.resolve([greenPass, colorPass, finishPass]);
    for (const name of ["greenPass", "colorPass", "finishPass"]) {
      expect(wgsl).toContain(`fn ${name}`);
    }
  });
});
