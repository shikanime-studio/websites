import type { ColorSpaceId } from "../../output/color-space";
import type { Encoding } from "./deliver";
import * as fc from "fast-check";
import { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { ColorSpaceIdSchema } from "../../output/color-space";
import { luma } from "../color-math";
import {
  GainOffset,
  lookOf,
  rowsAtATime,
  sharpen,
  toShaderLook,
} from "./deliver";

const space = fc.constantFrom(...ColorSpaceIdSchema.literals);
const headroom = fc.double({ min: 1, max: 4, noNaN: true });
const encoding = fc.constantFrom<Encoding>("standard", "pq", "linear", "gain");
/** As edits leave it: also none that sRGB has, or brighter than white. */
const edited = fc.double({ min: -0.5, max: 3, noNaN: true });
const shown = fc.double({ min: 0, max: 1, noNaN: true });

const look = (id: ColorSpaceId, kind: Encoding, stops: number) =>
  toShaderLook({ space: id, encoding: kind, headroom: stops, sharpness: 0 });

describe("lookOf", () => {
  it("is a number that the file can have, for any color", async () => {
    await fc.assert(
      fc.property(
        ...([space, encoding, headroom] as const),
        fc.tuple(edited, edited, edited),
        (id, kind, stops, rgb) => {
          const most = kind === "linear" ? 2 ** stops * 1.0001 : 1;
          for (const n of lookOf(look(id, kind, stops), d.vec3f(...rgb))) {
            expect(n).toBeGreaterThanOrEqual(0);
            expect(n).toBeLessThanOrEqual(most);
          }
        },
      ),
    );
  });

  it("keeps grays gray, and brighter ones brighter", async () => {
    await fc.assert(
      fc.property(
        ...([space, encoding, headroom, edited, edited] as const),
        (id, kind, stops, a, b) => {
          const shader = look(id, kind, stops);
          const [low, high] = [Math.min(a, b), Math.max(a, b)].map((n) =>
            lookOf(shader, d.vec3f(n)),
          ) as [d.v3f, d.v3f];
          for (const { x, y, z } of [low, high]) {
            expect(Math.abs(x - y)).toBeLessThan(2e-3);
            expect(Math.abs(x - z)).toBeLessThan(2e-3);
          }
          expect(low.x).toBeLessThanOrEqual(high.x + 1e-6);
        },
      ),
    );
  });

  it("changes nothing on the way to sRGB, up to white", async () => {
    await fc.assert(
      fc.property(headroom, fc.tuple(shown, shown, shown), (stops, rgb) => {
        const found = lookOf(look("srgb", "standard", stops), d.vec3f(...rgb));
        [...found].forEach((n, i) => expect(n).toBeCloseTo(rgb[i]!, 4));
      }),
    );
  });

  it("has a gain that makes the light of the photo that of the drawing", async () => {
    await fc.assert(
      fc.property(space, headroom, edited, (id, stops, gray) => {
        const at = (kind: Encoding) =>
          lookOf(look(id, kind, stops), d.vec3f(gray)).x;
        const light = at("linear");
        const base = Math.min(1, light);
        const gained = (base + GainOffset) * 2 ** (at("gain") * stops);
        expect(Math.abs(gained - GainOffset - light)).toBeLessThan(
          0.03 * light + 1e-4,
        );
      }),
    );
  });
});

describe("sharpen", () => {
  it("moves a color away from those around it, a little, and only in light", async () => {
    const rgb = fc.tuple(edited, edited, edited);
    await fc.assert(
      fc.property(rgb, rgb, shown, (color, around, sharpness) => {
        const [from, others] = [d.vec3f(...color), d.vec3f(...around)];
        const { x, y, z } = sharpen(from, others, sharpness).sub(from);
        const apart = luma(from.sub(others));
        expect(Math.abs(x - y)).toBeLessThan(1e-5);
        expect(Math.abs(x - z)).toBeLessThan(1e-5);
        expect(x * apart).toBeGreaterThanOrEqual(-1e-6);
        expect(Math.abs(x)).toBeLessThanOrEqual(0.1001);
        const same = sharpen(from, from, sharpness).sub(from);
        expect(Math.hypot(...same)).toBe(0);
      }),
    );
  });
});

describe("rowsAtATime", () => {
  it("is at least one, no more than there are, and never too much", async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 2 ** 20 }),
        fc.integer({ min: 1, max: 20_000 }),
        (rowBytes, height) => {
          const rows = rowsAtATime(rowBytes, height);
          expect(rows).toBeGreaterThanOrEqual(1);
          expect(rows).toBeLessThanOrEqual(height);
          expect(rows * rowBytes).toBeLessThanOrEqual(2 ** 25);
        },
      ),
    );
  });
});
