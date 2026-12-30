import type { Measured } from "./quality";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hasClosedEyes, isBlurry, isFine, qualityOf } from "./quality";

const level = fc.double({ min: 0, max: 1, noNaN: true });
const measured: fc.Arbitrary<Measured> = fc.record({
  sharpness: fc.option(level),
  eyes: fc.option(fc.array(level, { maxLength: 3 })),
  light: fc
    .record({ black: level, rest: level, range: level })
    .map(({ black, rest, range }) => ({
      ...{ black, range },
      white: (1 - black) * rest,
    })),
});

describe("the quality of a photo", () => {
  it("is from 0 to 1, and higher without a fault than with one", async () => {
    await fc.assert(
      fc.property(measured, measured, (a, b) => {
        for (const one of [a, b]) {
          expect(qualityOf(one)).toBeGreaterThanOrEqual(0);
          expect(qualityOf(one)).toBeLessThanOrEqual(1);
          expect(isFine(one)).toBe(!isBlurry(one) && !hasClosedEyes(one));
        }
        if (isFine(a) && !isFine(b)) {
          expect(qualityOf(a)).toBeGreaterThan(qualityOf(b));
        }
      }),
    );
  });

  it("is never lower for being sharper, or lit better", async () => {
    await fc.assert(
      fc.property(measured, level, level, (photo, more, less) => {
        const { light, sharpness } = photo;
        // Rounding can take the last digit.
        const atLeast = qualityOf(photo) - 1e-9;
        if (sharpness !== null) {
          const sharper = sharpness + (1 - sharpness) * more;
          expect(qualityOf({ ...photo, sharpness: sharper })).toBeGreaterThan(
            atLeast,
          );
        }
        const better = {
          black: light.black * less,
          white: light.white * less,
          range: light.range + (1 - light.range) * more,
        };
        expect(qualityOf({ ...photo, light: better })).toBeGreaterThan(atLeast);
      }),
    );
  });
});
