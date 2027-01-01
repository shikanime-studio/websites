import type { Rgb } from "@shikanime-studio/images/color-math";
import { luma, measureColor } from "@shikanime-studio/images/color-math";
import { anyColor } from "@shikanime-studio/images/testings/plugin";
import * as fc from "fast-check";
import { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { applyColor } from "../src/testings/drawing";
import whiten, { redness, whiteness } from "./whiten";

const amount = fc.double({ min: 0, max: 1, noNaN: true });
const settings = fc.record({ whiten: amount, brighten: amount });
const lumaOf = (color: Rgb) => luma(d.vec3f(...color));

/** Strongly colored, or dark: an iris, a lip or the back of a mouth. */
const notWhite = fc.oneof(
  anyColor.filter((rgb) => Math.min(...rgb) <= 0.4 * Math.max(...rgb)),
  anyColor.filter((rgb) => Math.max(...rgb) <= 0.12),
);

describe("whiten", () => {
  it("leaves alone what is dark or strongly colored", async () => {
    await fc.assert(
      fc.property(notWhite, settings, (color, params) => {
        applyColor(whiten, params, color).forEach((value, i) => {
          expect(value).toBeCloseTo(color[i]!, 4);
        });
      }),
    );
  });

  it("takes color out without a change in brightness", async () => {
    await fc.assert(
      fc.property(anyColor, amount, (color, by) => {
        const after = applyColor(whiten, { whiten: by }, color);
        expect(lumaOf(after)).toBeCloseTo(lumaOf(color), 4);
        expect(measureColor(after).chroma).toBeLessThan(
          measureColor(color).chroma + 1e-4,
        );
      }),
    );
  });

  it("only brightens, and what is white already the least", async () => {
    await fc.assert(
      fc.property(amount, amount, amount, (one, other, brighten) => {
        const [less, more] = [one, other].sort((a, b) => a - b) as [
          number,
          number,
        ];
        const gainOf = (level: number) =>
          applyColor(whiten, { brighten }, [level, level, level])[0] - level;
        expect(gainOf(less)).toBeGreaterThan(-1e-5);
        const isPlain = less >= 0.5;
        if (isPlain) expect(gainOf(more)).toBeLessThan(gainOf(less) + 1e-5);
        expect(gainOf(1)).toBeCloseTo(0, 5);
      }),
    );
  });
});

describe("less red eyes", () => {
  const level = fc.double({ min: 0, max: 0.35, noNaN: true });
  const flash = fc.tuple(fc.double({ min: 0.5, max: 1, noNaN: true }), level);

  it("leaves a dark gray pupil, and is half done at half", async () => {
    await fc.assert(
      fc.property(flash, amount, ([red, other], redEyes) => {
        const pupil: Rgb = [red, other * red, other * red];
        const all = applyColor(whiten, { redEyes: 1 }, pupil);
        expect(all[0] - all[1]).toBeCloseTo(0, 4);
        expect(lumaOf(all)).toBeLessThan(lumaOf(pupil));
        const some = applyColor(whiten, { redEyes }, pupil);
        expect(some[0]).toBeCloseTo(red + (all[0] - red) * redEyes, 4);
      }),
    );
  });

  it("leaves every color alone that has less red than a flash makes", async () => {
    await fc.assert(
      fc.property(anyColor, amount, (color, redEyes) => {
        fc.pre(redness(d.vec3f(...color)) === 0);
        applyColor(whiten, { redEyes }, color).forEach((value, i) => {
          expect(value).toBeCloseTo(color[i]!, 5);
        });
      }),
    );
  });
});

describe("whiteness", () => {
  it("is a part of the whole, and all of it for a bright gray", async () => {
    await fc.assert(
      fc.property(anyColor, (color) => {
        const white = whiteness(d.vec3f(...color));
        expect(white).toBeGreaterThanOrEqual(0);
        expect(white).toBeLessThanOrEqual(1);
        const top = Math.max(0.4, ...color);
        expect(whiteness(d.vec3f(top))).toBeCloseTo(1, 5);
      }),
    );
  });
});
