import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyTiles, drawPicture } from "../../testings/picture";
import { lightOf, LightSchema } from "./light";

const Side = 40;

describe("the light of a picture", () => {
  it("is made of parts of the whole, whatever is in it", async () => {
    await fc.assert(
      fc.property(anyTiles, (tiles) => {
        const light = lightOf(
          drawPicture(Side, Side, (x, y) => tiles(x / Side, y / Side)),
        );
        expect(Schema.is(LightSchema)(light)).toBe(true);
        expect(light.black + light.white).toBeLessThanOrEqual(1);
      }),
      { numRuns: 50 },
    );
  });

  it("says how much of it is plain black and plain white", async () => {
    const columns = fc.nat(Side / 2);
    await fc.assert(
      fc.property(columns, columns, (black, white) => {
        const { black: dark, white: bright } = lightOf(
          drawPicture(Side, Side, (x) => {
            const level = x < black ? 0 : x >= Side - white ? 255 : 128;
            return [level, level, level];
          }),
        );
        expect(dark).toBeCloseTo(black / Side);
        expect(bright).toBeCloseTo(white / Side);
      }),
      { numRuns: 50 },
    );
  });

  it("has a range as wide as what most of it is between", async () => {
    const level = fc.nat(255);
    await fc.assert(
      fc.property(level, level, (one, other) => {
        const { range } = lightOf(
          drawPicture(Side, Side, (x) => {
            const level = x < Side / 2 ? one : other;
            return [level, level, level];
          }),
        );
        expect(range).toBeCloseTo(Math.abs(one - other) / 255);
      }),
      { numRuns: 50 },
    );
  });
});
