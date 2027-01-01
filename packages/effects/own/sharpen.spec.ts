import * as fc from "fast-check";
import { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { brightness } from "../src/sealed/shader";
import {
  anyColor,
  anyPicture,
  middle,
  middleOf,
  pictureOf,
  PictureSide,
  toolsOn,
} from "../src/testings/drawing";
import sharpen from "./sharpen";

const few = { numRuns: 40 };
const settings = fc.record({
  amount: fc.double({ min: 0.05, max: 1, noNaN: true }),
  radius: fc.double({ min: 0.5, max: 2.5, noNaN: true }),
  masking: fc.double({ min: 0, max: 1, noNaN: true }),
});
type Sliders = Readonly<Record<keyof typeof sharpen.sliders, number>>;

/** What it makes of the pixel in the middle. */
function sharpened(picture: readonly d.v3f[], sliders: Sliders): d.v3f {
  const tools = { ...toolsOn(picture), sliders };
  const blurred = sharpen.passes!.blurred.pixel({
    ...tools,
    passes: { blurred: () => d.vec4f() },
  });
  return sharpen.pixel({ ...tools, passes: { blurred } })(middle());
}

/** An unsharp mask as it is explained anywhere, in one go. */
function inOneGo(picture: readonly d.v3f[], sliders: Sliders): number {
  const half = (PictureSide - 1) / 2;
  const all = picture.map((color, i) => {
    const [x, y] = [
      (i % PictureSide) - half,
      Math.floor(i / PictureSide) - half,
    ];
    const weight = Math.exp(-(x * x + y * y) / (2 * sliders.radius ** 2));
    return { weight, light: brightness(color) * weight };
  });
  const weights = all.reduce((sum, { weight }) => sum + weight, 0);
  return all.reduce((sum, { light }) => sum + light, 0) / weights;
}

const moved = (before: d.v3f, after: d.v3f) => [...after.sub(before)];

describe("sharpen", () => {
  it("leaves flat areas and slopes alone, and all at its defaults", async () => {
    const slope = fc.double({ min: -0.03, max: 0.03, noNaN: true });
    await fc.assert(
      fc.property(
        ...[anyColor, slope, slope, anyPicture, settings],
        (color, across, down, any, how) => {
          const flat = pictureOf((x, y) => color.add(x * across + y * down));
          for (const by of moved(middleOf(flat), sharpened(flat, how))) {
            expect(by).toBeCloseTo(0, 4);
          }
          const none = sharpened(any, { ...how, amount: 0 });
          expect(moved(middleOf(any), none)).toEqual([0, 0, 0]);
        },
      ),
      few,
    );
  });

  it("takes a pixel away from what is around it, in all channels", async () => {
    await fc.assert(
      fc.property(anyPicture, settings, (picture, how) => {
        const before = middleOf(picture);
        const away = brightness(before) - inOneGo(picture, how);
        const all = moved(before, sharpened(picture, { ...how, masking: 0 }));
        for (const by of all) {
          expect(by).toBeCloseTo(away * how.amount * 2, 3);
        }
        const edges = moved(before, sharpened(picture, how));
        expect(Math.abs(edges[0]!)).toBeLessThanOrEqual(
          Math.abs(all[0]!) + 1e-5,
        );
      }),
      few,
    );
  });
});
