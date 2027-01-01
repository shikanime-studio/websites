import * as fc from "fast-check";
import { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { brightness } from "../src/sealed/shader";
import {
  anyColor,
  anyLevel,
  anyPicture,
  middle,
  middleOf,
  pictureOf,
  PictureSide,
  toolsOn,
} from "../src/testings/drawing";
import noise from "./noise";

const few = { numRuns: 40 };
type Sliders = Readonly<Record<keyof typeof noise.sliders, number>>;
const settings = fc.record({ brightness: anyLevel, color: anyLevel });
/** Of a photo that is shown whole, up to one at its own size. */
const anyScale = fc.double({ min: 0.05, max: 1, noNaN: true });

/** What it makes of the pixel in the middle. */
function cleaned(picture: readonly d.v3f[], sliders: Sliders, scale = 1) {
  const { drawing, ...tools } = toolsOn(picture);
  return noise.pixel({
    ...tools,
    ...{ sliders, drawing: { ...drawing, scale }, passes: {} },
  })(middle());
}

const Middle = (PictureSide - 1) / 2;

describe("noise", () => {
  it("answers with a brightness that is there, and leaves flat areas", async () => {
    await fc.assert(
      fc.property(
        ...[anyPicture, anyColor, settings, anyScale],
        (picture, color, how, scale) => {
          const all = picture.map(brightness);
          const light = brightness(cleaned(picture, how, scale));
          expect(light).toBeGreaterThan(Math.min(...all) - 1e-4);
          expect(light).toBeLessThan(Math.max(...all) + 1e-4);

          const flat = pictureOf(() => color);
          const after = cleaned(flat, how, scale).sub(color);
          for (const by of after) expect(by).toBeCloseTo(0, 4);
        },
      ),
      few,
    );
  });

  it("keeps the brightness when only color is asked for", async () => {
    await fc.assert(
      fc.property(anyPicture, anyLevel, anyScale, (picture, color, scale) => {
        const after = cleaned(picture, { brightness: 0, color }, scale);
        expect(brightness(after)).toBeCloseTo(brightness(middleOf(picture)), 2);
      }),
      few,
    );
  });

  it("brings noise closer to what it lies on, and leaves an edge", async () => {
    const speck = fc.double({ min: -0.03, max: 0.03, noNaN: true });
    const specks = fc.array(speck, {
      minLength: PictureSide ** 2,
      maxLength: PictureSide ** 2,
    });
    const how = { brightness: 2 / 3, color: 0 };
    await fc.assert(
      fc.property(specks, anyLevel, (noises, level) => {
        const dark = 0.05 + level * 0.1;
        // A dark half with the pixel in it, next to a light one.
        const picture = pictureOf((x, y) => {
          const isMiddle = x === Middle && y === Middle;
          const by = isMiddle ? 0.04 : noises[y * PictureSide + x]!;
          return d.vec3f((x <= Middle ? dark : 0.9) + by);
        });
        expect(Math.abs(cleaned(picture, how).x - dark)).toBeLessThan(0.035);
      }),
      few,
    );
  });
});
