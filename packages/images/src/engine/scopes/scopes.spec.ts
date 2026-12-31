import * as fc from "fast-check";
import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { anyColor, anyLevel } from "../../testings/plugin";
import { hueColor, hueRgb } from "../color-math";
import {
  brightnessOf,
  chromaAt,
  chromaOf,
  countColors,
  countLevels,
  hueTowards,
} from "./scopes";

type Rgb = readonly [number, number, number];
const chroma = (rgb: Rgb) => [...chromaOf(d.vec3f(...rgb))] as [number, number];

describe("chromaOf", () => {
  it("is within the scope for any color", async () => {
    await fc.assert(
      fc.property(anyColor, (color) => {
        for (const side of chroma(color)) {
          expect(Math.abs(side)).toBeLessThanOrEqual(0.5 + 1e-4);
        }
      }),
    );
  });

  it("has every gray in the middle", async () => {
    await fc.assert(
      fc.property(anyLevel, (level) => {
        for (const side of chroma([level, level, level])) {
          expect(side).toBeCloseTo(0, 5);
        }
      }),
    );
  });

  it("keeps the direction of a hue, and is as far out as it is strong", async () => {
    await fc.assert(
      fc.property(anyLevel, anyLevel, anyLevel, (hue, gray, strength) => {
        const [r, g, b] = hueColor(hue);
        const mixed = [r, g, b].map((v) => gray + (v - gray) * strength);
        const [x, y] = chroma(mixed as unknown as Rgb);
        const [fullX, fullY] = chroma([r, g, b]);
        expect(x).toBeCloseTo(fullX * strength, 4);
        expect(y).toBeCloseTo(fullY * strength, 4);
      }),
    );
  });
});

describe("hueTowards", () => {
  it("finds the hue of a color by its place on the scope", async () => {
    await fc.assert(
      fc.property(anyLevel, (hue) => {
        const { x, y } = chromaAt(hueRgb(hue));
        const away = Math.abs(hueTowards(x, y) - hue);
        expect(Math.min(away, 1 - away)).toBeLessThan(1e-3);
      }),
    );
  });
});

describe("brightnessOf", () => {
  const counts = fc.array(fc.nat(1e6), { minLength: 1, maxLength: 64 });
  const full = fc.integer({ min: 1, max: 5000 });

  it("shows what occurs, and nothing else", async () => {
    await fc.assert(
      fc.property(counts, full, (counted, most) => {
        const pixels = counted.reduce((sum, count) => sum + count, 0);
        const cells = brightnessOf(counted, pixels, most);
        cells.forEach((cell, i) => expect(cell > 0).toBe(counted[i]! > 0));
      }),
    );
  });

  it("is brighter for more, and does not depend on the size of a photo", async () => {
    await fc.assert(
      fc.property(
        counts,
        full,
        fc.integer({ min: 2, max: 9 }),
        (counted, most, by) => {
          const sorted = [...counted].sort((a, b) => a - b);
          const pixels = sorted.reduce((sum, count) => sum + count, 0);
          const cells = brightnessOf(sorted, pixels, most);
          expect([...cells]).toEqual([...cells].sort((a, b) => a - b));
          const larger = brightnessOf(
            sorted.map((c) => c * by),
            pixels * by,
            most,
          );
          larger.forEach((cell, i) => {
            expect(Math.abs(cell - cells[i]!)).toBeLessThanOrEqual(1);
          });
        },
      ),
    );
  });
});

describe("the counting shaders", () => {
  it("compile", () => {
    expect(tgpu.resolve([countLevels])).toContain("fn countLevels");
    expect(tgpu.resolve([countColors])).toContain("fn countColors");
  });
});
