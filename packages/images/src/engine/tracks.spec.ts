import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyColor } from "../testings/plugin";
import { hueRgb, measureColor } from "./color-math";
import {
  Gray,
  hueTrack,
  mixRgb,
  purityTrack,
  shadeRgb,
  shadeTrack,
  toneTrack,
  vividTrack,
} from "./tracks";

const level = fc.double({ min: 0, max: 1, noNaN: true });

describe("mixRgb", () => {
  it("starts at one color, ends at the other, and stays between", async () => {
    await fc.assert(
      fc.property(anyColor, anyColor, level, (from, to, share) => {
        expect(mixRgb(from, to, 0)).toEqual(from);
        mixRgb(from, to, 1).forEach((value, i) => {
          expect(value).toBeCloseTo(to[i]!, 9);
        });
        mixRgb(from, to, share).forEach((value, i) => {
          const pair = [from[i]!, to[i]!];
          expect(value).toBeGreaterThanOrEqual(Math.min(...pair) - 1e-9);
          expect(value).toBeLessThanOrEqual(Math.max(...pair) + 1e-9);
        });
      }),
    );
  });
});

describe("hueTrack", () => {
  it("goes from one hue to the other, as strong as they get", async () => {
    await fc.assert(
      fc.property(level, level, (from, to) => {
        const track = hueTrack(from, to);
        expect(track[0]).toEqual(hueRgb(from));
        expect(track.at(-1)).toEqual(hueRgb(to));
        for (const color of track) {
          expect(measureColor(color).chroma).toBeCloseTo(1, 5);
        }
      }),
    );
  });
});

describe("vividTrack and purityTrack", () => {
  it("start at gray, and only get stronger", async () => {
    await fc.assert(
      fc.property(level, level, (hue, most) => {
        for (const track of [vividTrack(most), purityTrack(hue)]) {
          expect(track[0]).toEqual(Gray);
          const strength = track.map((color) => measureColor(color).chroma);
          strength.slice(1).forEach((now, i) => {
            expect(now).toBeGreaterThanOrEqual(strength[i]! - 1e-6);
          });
        }
      }),
    );
  });
});

describe("shadeRgb", () => {
  it("goes from black through the color to white", async () => {
    await fc.assert(
      fc.property(anyColor, level, level, (color, a, b) => {
        expect(shadeRgb(color, 0)).toEqual([0, 0, 0]);
        expect(shadeRgb(color, 0.5)).toEqual(color);
        expect(shadeRgb(color, 1)).toEqual([1, 1, 1]);
        const [dark, light] = [Math.min(a, b), Math.max(a, b)];
        shadeRgb(color, light).forEach((value, i) => {
          expect(value).toBeGreaterThanOrEqual(
            shadeRgb(color, dark)[i]! - 1e-9,
          );
        });
      }),
    );
  });
});

describe("shadeTrack and toneTrack", () => {
  it("only get brighter", async () => {
    await fc.assert(
      fc.property(anyColor, level, level, (color, a, b) => {
        const tones = toneTrack(Math.min(a, b), Math.max(a, b));
        for (const track of [shadeTrack(color), tones]) {
          const light = track.map((one) => measureColor(one).brightness);
          light.slice(1).forEach((now, i) => {
            expect(now).toBeGreaterThanOrEqual(light[i]! - 1e-6);
          });
        }
      }),
    );
  });
});
