import * as fc from "fast-check";
import { d, std } from "typegpu";
import { describe, expect, it } from "vitest";
import {
  decodeSrgb,
  encodeSrgb,
  hueColor,
  hueOf,
  luma,
  rotateHue,
} from "./color-math";

const level = fc.double({ min: 0, max: 1, noNaN: true });
const color = fc.tuple(level, level, level).map((rgb) => d.vec3f(...rgb));
const turns = fc.double({ min: -2, max: 2, noNaN: true });

function expectClose(actual: d.v3f, expected: d.v3f, digits = 4) {
  [...actual].forEach((value, i) => {
    expect(value).toBeCloseTo(expected[i]!, digits);
  });
}

describe("luma", () => {
  it("of a gray is the gray, and is linear", async () => {
    await fc.assert(
      fc.property(color, color, level, (a, b, gray) => {
        expect(luma(d.vec3f(gray))).toBeCloseTo(gray, 5);
        expect(luma(a.add(b))).toBeCloseTo(luma(a) + luma(b), 5);
      }),
    );
  });
});

describe("hueColor", () => {
  it("is fully saturated, and repeats every turn", async () => {
    await fc.assert(
      fc.property(turns, (hue) => {
        const pure = hueColor(hue);
        expect(Math.max(...pure)).toBeCloseTo(1, 4);
        expect(Math.min(...pure)).toBeCloseTo(0, 4);
        expectClose(hueColor(hue + 1), pure);
      }),
    );
  });

  it("starts at red, then passes green and blue", () => {
    expectClose(hueColor(0), d.vec3f(1, 0, 0));
    expectClose(hueColor(1 / 3), d.vec3f(0, 1, 0));
    expectClose(hueColor(2 / 3), d.vec3f(0, 0, 1));
  });
});

describe("hueOf", () => {
  /** How far apart two places on the wheel are. */
  const apart = (a: number, b: number) => {
    const away = Math.abs(a - b) % 1;
    return Math.min(away, 1 - away);
  };

  it("finds the hue again, however pale or dark the color is", async () => {
    const some = fc.double({ min: 0.05, max: 1, noNaN: true });
    await fc.assert(
      fc.property(turns, some, level, (hue, strength, gray) => {
        const pale = std.mix(d.vec3f(gray), hueColor(hue), strength);
        expect(apart(hueOf(pale), hue)).toBeLessThan(0.0001);
      }),
    );
  });

  it("is a place on the wheel for any color", async () => {
    await fc.assert(
      fc.property(color, level, (rgb, gray) => {
        expect(hueOf(rgb)).toBeGreaterThanOrEqual(0);
        expect(hueOf(rgb)).toBeLessThanOrEqual(1);
        expect(hueOf(d.vec3f(gray))).toBe(0);
      }),
    );
  });
});

describe("rotateHue", () => {
  it("is a rotation: it can be undone, adds up, and keeps grays", async () => {
    await fc.assert(
      fc.property(color, turns, turns, level, (rgb, a, b, gray) => {
        expectClose(rotateHue(rotateHue(rgb, a), -a), rgb);
        expectClose(rotateHue(rotateHue(rgb, a), b), rotateHue(rgb, a + b));
        expectClose(rotateHue(rgb, 1), rgb);
        expectClose(rotateHue(d.vec3f(gray), a), d.vec3f(gray));
      }),
    );
  });
});

describe("encodeSrgb", () => {
  /** The other direction, from the sRGB standard. */
  const decode = (v: number) =>
    v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  const light = fc.double({ min: -4, max: 4, noNaN: true });

  it("is undone by the decoding the standard gives", async () => {
    await fc.assert(
      fc.property(color, (linear) => {
        const decoded = Array.from(encodeSrgb(linear), decode) as [
          ...[number, number, number],
        ];
        expectClose(d.vec3f(...decoded), linear);
      }),
    );
  });

  it("never turns a brighter light darker, and mirrors those below 0", async () => {
    await fc.assert(
      fc.property(light, light, (a, b) => {
        const [low, high] = [Math.min(a, b), Math.max(a, b)];
        const encoded = encodeSrgb(d.vec3f(low, high, -high));
        expect(encoded.x).toBeLessThanOrEqual(encoded.y);
        expect(encoded.z).toBeCloseTo(-encoded.y, 6);
      }),
    );
  });

  it("is undone by decodeSrgb, also beyond what a screen shows", async () => {
    await fc.assert(
      fc.property(fc.tuple(light, light, light), (rgb) => {
        const linear = d.vec3f(...rgb);
        expectClose(decodeSrgb(encodeSrgb(linear)), linear, 3);
      }),
    );
  });
});
