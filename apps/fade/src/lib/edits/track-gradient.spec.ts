import type { Rgb } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { trackGradient } from "./track-gradient";

const level = fc.integer({ min: 0, max: 255 });
const color = fc.tuple(level, level, level);

describe("trackGradient", () => {
  it("has each color in turn, evenly from one end to the other", async () => {
    await fc.assert(
      fc.property(
        fc.array(color, { minLength: 2, maxLength: 13 }),
        (colors) => {
          const track = colors.map(([r, g, b]): Rgb => [
            r / 255,
            g / 255,
            b / 255,
          ]);
          const stops = [
            ...trackGradient(track).matchAll(
              /rgb\(([\d ]+)\) [^*]*\* ([\d.]+)\)/g,
            ),
          ];
          expect(stops.map(([, rgb]) => rgb!.split(" ").map(Number))).toEqual(
            colors,
          );
          stops.forEach(([, , share], i) => {
            expect(Number(share)).toBeCloseTo(i / (colors.length - 1), 3);
          });
        },
      ),
    );
  });
});
