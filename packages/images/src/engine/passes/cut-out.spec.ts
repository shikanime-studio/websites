import type { Color } from "../kernel-fixture";
import * as fc from "fast-check";
import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { PeopleParts, PhotoParts } from "../graph/people";
import { anyColor } from "../plugin-fixture";
import {
  againFragment,
  decided,
  isCutOut,
  shareOf,
  surenessOf,
} from "./cut-out";
import { cutOutFragment, sidesFragment } from "./people";

const fraction = fc.double({ min: 0, max: 1, noNaN: true });
/** Enough of a side around to go by. */
const enough = fc.double({ min: 0.15, max: 1, noNaN: true });

const side = (color: Color, weight: number) =>
  d.vec4f(d.vec3f(...color).mul(weight), weight);
const blend = (a: Color, b: Color, share: number): Color => [
  a[0] * share + b[0] * (1 - share),
  a[1] * share + b[1] * (1 - share),
  a[2] * share + b[2] * (1 - share),
];
const apart = (a: Color, b: Color) =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe("shareOf", () => {
  it("tells how much of a blend is the person, whatever the map says", async () => {
    await fc.assert(
      fc.property(
        ...[anyColor, anyColor, fraction, fraction, enough, enough],
        (person, backdrop, share, found, a, b) => {
          fc.pre(apart(person, backdrop) > 0.35);
          const told = shareOf(
            d.vec3f(...blend(person, backdrop, share)),
            side(person, a),
            side(backdrop, b),
            found,
          );
          expect(told).toBeCloseTo(share, 3);
        },
      ),
    );
  });

  it("goes by the map where colors tell nothing", async () => {
    await fc.assert(
      fc.property(
        ...[anyColor, anyColor, anyColor, fraction, enough],
        (color, person, backdrop, found, weight) => {
          const near = blend(person, backdrop, 0.95);
          const cases = [
            // Only one side is near.
            [side(person, weight), side(backdrop, 0)],
            [side(person, 0), side(backdrop, weight)],
            // Both sides look the same.
            [side(person, weight), side(near, weight)],
          ] as const;
          for (const [inside, outside] of cases) {
            expect(
              shareOf(d.vec3f(...color), inside, outside, found),
            ).toBeCloseTo(found, 4);
          }
        },
      ),
    );
  });

  it("is the rest of it for the mask of the other side", async () => {
    await fc.assert(
      fc.property(
        ...[anyColor, anyColor, anyColor, fraction, fraction, fraction],
        (color, one, other, found, a, b) => {
          const at = d.vec3f(...color);
          const [inside, outside] = [side(one, a), side(other, b)];
          const share = shareOf(at, inside, outside, found);
          const rest = shareOf(at, outside, inside, 1 - found);
          expect(share).toBeGreaterThanOrEqual(-1e-6);
          expect(share).toBeLessThanOrEqual(1 + 1e-6);
          expect(share + rest).toBeCloseTo(1, 3);
        },
      ),
    );
  });
});

describe("decided", () => {
  it("has no doubts near nothing and near all, and turns around with the map", async () => {
    await fc.assert(
      fc.property(fraction, fraction, (cover, other) => {
        const [low, high] = [cover, other].sort((a, b) => a - b);
        expect(decided(low!)).toBeLessThanOrEqual(decided(high!));
        expect(decided(cover) + decided(1 - cover)).toBeCloseTo(1, 5);
        expect(decided(cover * 0.15)).toBe(0);
      }),
    );
  });
});

describe("surenessOf", () => {
  it("is never sure of both sides, and is of a cell that is all of one", async () => {
    await fc.assert(
      fc.property(fraction, (cover) => {
        const both = [surenessOf(cover, 1), surenessOf(cover, 0)];
        expect(Math.min(...both)).toBe(0);
      }),
    );
    expect(surenessOf(1, 1)).toBe(1);
    expect(surenessOf(0, 0)).toBe(1);
  });
});

describe("isCutOut", () => {
  it("is so for a backdrop alone, and for all but the backdrop", async () => {
    await fc.assert(
      fc.property(fc.subarray([...PeopleParts]), (parts) => {
        const shown = PhotoParts.filter((part) => parts.includes(part));
        const others = shown.filter((part) => part !== "backdrop");
        const isBackdrop = shown.length > others.length;
        const isEither =
          (isBackdrop && others.length === 0) ||
          (!isBackdrop && others.length === PhotoParts.length - 1);
        expect(isCutOut(parts)).toBe(isEither);
      }),
    );
  });
});

describe("the passes", () => {
  it("compile to shaders", () => {
    const passes = { sidesFragment, againFragment, cutOutFragment };
    const wgsl = tgpu.resolve(Object.values(passes));
    for (const name of Object.keys(passes)) {
      expect(wgsl).toContain(`fn ${name}`);
    }
  });
});
