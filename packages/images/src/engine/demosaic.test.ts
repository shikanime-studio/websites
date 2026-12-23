import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { XTrans } from "../codec/raf-fixture";
import {
  colorPass,
  createChromaKernel,
  createDemosaicKernels,
  createSpeckleKernel,
  finishPass,
  greenPass,
} from "./demosaic";

const Size = 36;
const Bayer = Array.from(
  { length: 36 },
  (_, i) => (Math.floor(i / 6) % 2) + (i % 2),
);

type Color = readonly [number, number, number];
type Picture = (x: number, y: number) => Color;

/** Measure one color per pixel, rebuild the others, and compare. */
function worstError(pattern: readonly number[], picture: Picture): number {
  const color = (x: number, y: number) => pattern[(y % 6) * 6 + (x % 6)]!;
  const sensor = {
    color,
    value: (x: number, y: number) => picture(x, y)[color(x, y)]!,
    size: () => d.vec2i(Size, Size),
  };
  const { green } = createDemosaicKernels(sensor);
  const chroma = createChromaKernel(sensor, green);
  let worst = 0;
  for (let y = 4; y < Size - 4; y++) {
    for (let x = 4; x < Size - 4; x++) {
      const result = chroma(x, y);
      picture(x, y).forEach((value, channel) => {
        worst = Math.max(worst, Math.abs(result[channel]! - value));
      });
    }
  }
  return worst;
}

describe.each([
  ["X-Trans", XTrans],
  ["Bayer", Bayer],
])("demosaic of %s", (_name, pattern) => {
  it("rebuilds a flat color exactly", () => {
    expect(worstError(pattern, () => [0.8, 0.4, 0.1])).toBeLessThan(1e-4);
  });

  it("follows a gradient", () => {
    const gradient: Picture = (x, y) => [
      0.2 + x / 100,
      0.3 + x / 100,
      0.1 + y / 200,
    ];
    expect(worstError(pattern, gradient)).toBeLessThan(0.02);
  });

  it("keeps a gray edge sharp and gray", () => {
    const edge: Picture = (x) => (x < 18 ? [0.1, 0.1, 0.1] : [0.8, 0.8, 0.8]);
    expect(worstError(pattern, edge)).toBeLessThan(0.08);
  });
});

it("removes a speck of color, and keeps its brightness", () => {
  const clean = createSpeckleKernel((x, y) =>
    x === 5 && y === 5 ? d.vec3f(0.9, 0.5, 0.1) : d.vec3f(0.5),
  );
  const [r, g, b] = clean(5, 5);
  expect(r).toBeCloseTo(g, 2);
  expect(b).toBeCloseTo(g, 2);
  expect(g).toBeCloseTo(0.5, 2);
});

it("compiles to a shader for each pass", () => {
  const wgsl = tgpu.resolve([greenPass, colorPass, finishPass]);
  expect(wgsl).toContain("fn greenPass");
  expect(wgsl).toContain("fn colorPass");
  expect(wgsl).toContain("fn finishPass");
});
