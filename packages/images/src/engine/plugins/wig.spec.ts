import type { Color } from "../../testings/kernel";
import * as fc from "fast-check";
import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { anyColor } from "../../testings/plugin";
import { luma } from "../color-math";
import { valuesOf } from "../plugin";
import {
  aroundOf,
  dullness,
  likeBehind,
  tapWithin,
  tidy,
  wig,
  withoutShine,
  withoutStrand,
} from "./wig";

const fraction = fc.double({ min: 0, max: 1, noNaN: true });
const vec = (color: Color) => d.vec3f(...color);
const expectSame = (color: d.v3f, wanted: Color, digits = 4) =>
  wanted.forEach((value, i) => expect(color[i]!).toBeCloseTo(value, digits));

describe("withoutShine", () => {
  it("only takes light away, and none below the hair around", async () => {
    await fc.assert(
      fc.property(
        ...[anyColor, anyColor, fraction, fraction],
        (color, hair, amount, tint) => {
          const own = luma(vec(color));
          const now = luma(withoutShine(vec(color), vec(hair), amount, tint));
          expect(now).toBeLessThan(own + 1e-4);
          const least = Math.min(own, Math.max(luma(vec(hair)), 0.02));
          expect(now).toBeGreaterThan(least - 1e-3);
        },
      ),
    );
  });

  it("leaves hair without shine as it is, and all of it at zero", async () => {
    await fc.assert(
      fc.property(
        ...[anyColor, anyColor, fraction, fraction],
        (color, other, amount, tint) => {
          const own = vec(color);
          expectSame(withoutShine(own, own, amount, tint), color);
          expectSame(withoutShine(own, vec(other), 0, tint), color);
        },
      ),
    );
  });
});

describe("withoutStrand", () => {
  it("covers a strand before one calm color, and nothing else", async () => {
    await fc.assert(
      fc.property(
        ...[anyColor, anyColor, fraction, fraction],
        (color, behind, share, amount) => {
          const now = withoutStrand(vec(color), vec(behind), share, amount);
          // Between what was there and what is behind it.
          color.forEach((value, i) => {
            const [low, high] = [value, behind[i]!].sort((a, b) => a - b);
            expect(now[i]!).toBeGreaterThan(low! - 1e-4);
            expect(now[i]!).toBeLessThan(high! + 1e-4);
          });
          expectSame(
            withoutStrand(vec(color), vec(behind), share / 2, amount),
            color,
          );
          const away = Math.hypot(...color.map((v, i) => v - behind[i]!));
          if (away > 0.1) {
            expectSame(withoutStrand(vec(color), vec(behind), 1, 1), behind);
          }
        },
      ),
    );
  });
});

describe("what is looked at", () => {
  it("counts less the brighter it is, and the less it is like it", async () => {
    await fc.assert(
      fc.property(fraction, fraction, fraction, (own, a, b) => {
        const [near, far] = [Math.min(a, b), Math.max(a, b)];
        expect(dullness(near, near)).toBeGreaterThan(
          dullness(near, far) - 1e-9,
        );
        expect(likeBehind(near, 0.1)).toBeGreaterThanOrEqual(
          likeBehind(far, 0.1),
        );
        expect(dullness(own, a)).toBeGreaterThan(0);
      }),
    );
  });

  it("is within the reach that the sliders say", async () => {
    await fc.assert(
      fc.property(
        ...[fc.nat(47), fraction, fraction, fc.integer({ min: 1, max: 9000 })],
        (index, strandSize, shineSize, side) => {
          const { x, y } = tapWithin(index);
          expect(Math.hypot(x, y)).toBeLessThanOrEqual(1);
          const photo = { width: side, height: Math.ceil(side / 2) };
          const params = valuesOf(wig.params, { strandSize, shineSize });
          const reach =
            wig.kind === "pass"
              ? wig.reach!({ photo, scale: 1, params })
              : null;
          const around = aroundOf({ strandSize, shineSize });
          for (const far of [around.strands, around.shine]) {
            expect(reach!.width).toBeGreaterThanOrEqual(far * side);
          }
        },
      ),
    );
  });
});

describe("the shader", () => {
  it("compiles", () => {
    expect(tgpu.resolve([tidy])).toContain("@fragment");
  });
});
