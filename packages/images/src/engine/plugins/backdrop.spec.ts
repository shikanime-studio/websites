import type { Color } from "../../testings/kernel";
import * as fc from "fast-check";
import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { anyColor } from "../../testings/plugin";
import { luma } from "../color-math";
import { valuesOf } from "../plugin";
import {
  amountOf,
  backdrop,
  finish,
  gather,
  likeness,
  paperAt,
  paperColor,
  partBehind,
  replaceBehind,
  spread,
  standsOut,
  tapAt,
} from "./backdrop";

const fraction = fc.double({ min: 0, max: 1, noNaN: true });
const vec = (color: Color) => d.vec3f(...color);
const blend = (over: Color, under: Color, share: number): Color => [
  over[0] * share + under[0] * (1 - share),
  over[1] * share + under[1] * (1 - share),
  over[2] * share + under[2] * (1 - share),
];
const expectColor = (color: d.v3f, wanted: Color, digits = 2) =>
  wanted.forEach((value, i) => expect(color[i]!).toBeCloseTo(value, digits));

/** What is on the picture once the pixel is let through the mask. */
const laid = (
  color: Color,
  share: number,
  old: Color,
  now: Color,
  mask = share,
) => {
  const { x, y, z } = replaceBehind(
    ...[vec(color), mask, share, vec(old), vec(now)],
  );
  return vec(blend([x, y, z], color, mask));
};

describe("replaceBehind", () => {
  it("leaves nothing of the old backdrop in the edge of a person", async () => {
    await fc.assert(
      fc.property(
        ...[anyColor, anyColor, anyColor, fraction],
        (person, old, now, share) => {
          const seen = blend(old, person, share);
          expectColor(laid(seen, share, old, now), blend(now, person, share));
        },
      ),
    );
  });

  it("keeps more of a pixel than the mask says, when it is asked to", async () => {
    await fc.assert(
      fc.property(
        ...[anyColor, anyColor, anyColor, fraction, fraction],
        (person, old, now, share, more) => {
          const mask = 0.05 + 0.95 * Math.max(share, more);
          const seen = blend(old, person, share * mask);
          expectColor(
            laid(seen, share * mask, old, now, mask),
            blend(now, person, share * mask),
          );
        },
      ),
    );
  });

  it("changes no one in front, and all that is behind", async () => {
    await fc.assert(
      fc.property(anyColor, anyColor, anyColor, (color, old, now) => {
        expectColor(laid(color, 0, old, now), color);
        expectColor(laid(color, 1, old, now), now);
      }),
    );
  });

  it("never makes a color that no screen has", async () => {
    await fc.assert(
      fc.property(
        ...[anyColor, anyColor, anyColor, fraction],
        (color, old, now, share) => {
          for (const value of laid(color, share, old, now)) {
            expect(value).toBeGreaterThan(-1e-3);
            expect(value).toBeLessThan(1 + 1e-3);
          }
        },
      ),
    );
  });
});

describe("standsOut", () => {
  it("is nothing for the backdrop's own color, and grows with the distance", async () => {
    await fc.assert(
      fc.property(anyColor, anyColor, fraction, (color, around, by) => {
        const nearer = blend(color, around, by);
        expect(standsOut(vec(around), vec(around))).toBe(0);
        expect(standsOut(vec(nearer), vec(around))).toBeLessThanOrEqual(
          standsOut(vec(color), vec(around)) + 1e-6,
        );
      }),
    );
  });
});

describe("likeness", () => {
  it("is all for the same color, and less for one that is further", async () => {
    const alike = fc.double({ min: 0.05, max: 1, noNaN: true });
    await fc.assert(
      fc.property(
        ...[anyColor, anyColor, fraction, alike],
        (color, before, by, within) => {
          const nearer = blend(color, before, by);
          expect(likeness(vec(before), vec(before), within)).toBe(1);
          expect(
            likeness(vec(nearer), vec(before), within),
          ).toBeGreaterThanOrEqual(
            likeness(vec(color), vec(before), within) - 1e-6,
          );
        },
      ),
    );
  });
});

describe("paperColor", () => {
  it("is as bright as asked, and gray without richness", async () => {
    await fc.assert(
      fc.property(fraction, fraction, fraction, (hue, richness, light) => {
        const color = paperColor(hue, richness, light);
        expect(luma(color)).toBeCloseTo(light, 3);
        expect(Math.max(...color)).toBeLessThan(1 + 1e-4);
        expect(Math.min(...color)).toBeGreaterThan(-1e-4);
        expectColor(paperColor(hue, 0, light), [light, light, light], 4);
      }),
    );
  });
});

describe("paperAt", () => {
  const at = fc.tuple(fraction, fraction);
  const aspect = fc.double({ min: 0.3, max: 3, noNaN: true });
  const signed = fc.double({ min: -1, max: 1, noNaN: true });

  it("is one color without light, and is darker below as asked", async () => {
    await fc.assert(
      fc.property(
        ...[anyColor, at, at, aspect, signed],
        (color, [x, y], [, lower], wide, slope) => {
          const plain = { color: vec(color), glow: 0, slope: 0 };
          expectColor(paperAt(plain, d.vec2f(x, y), wide), color, 5);
          const [above, below] = [y, lower]
            .sort((a, b) => a - b)
            .map((row) =>
              luma(paperAt({ ...plain, slope }, d.vec2f(x, row), wide)),
            );
          expect((above! - below!) * Math.sign(slope)).toBeGreaterThan(-1e-5);
        },
      ),
    );
  });

  it("is no brighter further from the light", async () => {
    await fc.assert(
      fc.property(
        anyColor,
        at,
        aspect,
        fraction,
        (color, [x, y], wide, glow) => {
          const paper = { color: vec(color), glow, slope: 0 };
          const further = d.vec2f(0.5 + (x - 0.5) * 2, 0.45 + (y - 0.45) * 2);
          expect(luma(paperAt(paper, further, wide))).toBeLessThan(
            luma(paperAt(paper, d.vec2f(x, y), wide)) + 1e-5,
          );
        },
      ),
    );
  });
});

describe("partBehind", () => {
  const side = fc.integer({ min: 1, max: 9000 });
  const sides = fc.record({ width: side, height: side });
  const larger = fc.double({ min: 1, max: 4, noNaN: true });

  it("fills the frame with a part of the picture, not stretched", async () => {
    await fc.assert(
      fc.property(
        ...[sides, sides, larger, fraction, fraction],
        (frame, picture, size, across, down) => {
          const { start, span } = partBehind(frame, picture, {
            ...{ size, across, down },
          });
          for (const [from, long] of [
            [start.x, span.x],
            [start.y, span.y],
          ] as const) {
            expect(from).toBeGreaterThanOrEqual(0);
            expect(long).toBeGreaterThan(0);
            expect(from + long).toBeLessThan(1 + 1e-5);
          }
          const scale = [
            frame.width / (span.x * picture.width),
            frame.height / (span.y * picture.height),
          ] as const;
          expect(scale[0] / scale[1]).toBeCloseTo(1, 3);
          // Along one side, all of it that this size has room for.
          expect(Math.max(span.x, span.y)).toBeCloseTo(1 / size, 4);
        },
      ),
    );
  });
});

describe("tapAt", () => {
  it("looks around a place evenly, about as far as it blurs by", () => {
    const taps = Array.from({ length: 32 }, (_, i) => tapAt(i));
    const mean = (values: readonly number[]) =>
      values.reduce((sum, value) => sum + value, 0) / values.length;
    for (const along of [taps.map(({ x }) => x), taps.map(({ y }) => y)]) {
      expect(Math.abs(mean(along))).toBeLessThan(0.1);
      expect(mean(along.map((far) => far ** 2))).toBeCloseTo(1, 0);
    }
  });
});

describe("the sliders", () => {
  it("show nothing at zero, and more the further they are", async () => {
    await fc.assert(
      fc.property(fraction, fraction, fraction, (fill, blur, by) => {
        expect(amountOf({ fill: 0, blur: 0 })).toBe(0);
        const less = amountOf({ fill: fill * by, blur: blur * by });
        expect(less).toBeLessThanOrEqual(amountOf({ fill, blur }));
      }),
    );
  });

  it("look further around for more blur, and in larger drawings", async () => {
    const side = fc.integer({ min: 100, max: 9000 });
    await fc.assert(
      fc.property(side, side, fraction, fraction, (width, height, blur, by) => {
        if (backdrop.kind !== "pass") throw new Error("It draws a whole image");
        const reachOf = (scale: number, amount: number) =>
          backdrop.reach!({
            photo: { width: width * scale, height: height * scale },
            params: { ...valuesOf(backdrop.params), blur: amount },
            scale,
          }).width;
        expect(reachOf(1, blur * by)).toBeLessThanOrEqual(reachOf(1, blur));
        expect(reachOf(by, blur)).toBeLessThanOrEqual(reachOf(1, blur));
      }),
    );
  });
});

describe("the passes", () => {
  it("compile to shaders", () => {
    const passes = { gather, spread, finish };
    const wgsl = tgpu.resolve(Object.values(passes));
    for (const name of Object.keys(passes)) {
      expect(wgsl).toContain(`fn ${name}`);
    }
  });
});
