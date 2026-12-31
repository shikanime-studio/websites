import type { Overlay } from "../graph/overlay";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyReshape } from "../../testings/reshape";
import { builtinPlugins } from "../plugins";
import { frameCrop } from "../plugins/crop";
import { frameUvOf, framingOf, photoUvOf, wholePhoto } from "./framing";

const photo = { width: 300, height: 200 };
const overlay: fc.Arbitrary<Overlay> = fc.record({
  modules: fc.constantFrom<Overlay["modules"][]>(
    {},
    { light: { exposure: 1 } },
    { crop: { left: 0 } },
    { crop: { left: 0.25 } },
    { crop: { left: 0.5, turns: 1 } },
  ),
  opacity: fc.constantFrom(0, 1),
  mask: fc.constant({ kind: "all" }),
});

describe("framingOf", () => {
  it("uses the lowest crop that cuts anything, or shows the whole photo", async () => {
    await fc.assert(
      fc.property(fc.array(overlay), (overlays) => {
        const crop = overlays
          .map(({ modules }) => modules.crop)
          .find((values) => values?.left);
        const whole = {
          ...{ left: 0, top: 0, right: 0, bottom: 0 },
          ...{ angle: 0, turns: 0, mirrored: 0 },
        };
        expect(framingOf(overlays, builtinPlugins, photo)).toEqual(
          crop ? frameCrop(photo, { ...whole, ...crop }) : wholePhoto(photo),
        );
      }),
    );
  });

  // It is written out for every drawing, and the maps of people are large.
  it("holds only the size of a photo, not what else is known of it", async () => {
    await fc.assert(
      fc.property(fc.array(overlay), fc.uint8Array(), (overlays, cover) => {
        const people = { faces: [], bodies: [], cover };
        const known = { ...photo, people };
        const framing = framingOf(overlays, builtinPlugins, known);
        expect(framing).toStrictEqual(
          framingOf(overlays, builtinPlugins, photo),
        );
      }),
    );
  });
});

/** Any crop of any photo, corrected or bent or neither. */
const framed = fc
  .record({
    width: fc.integer({ min: 50, max: 9000 }),
    height: fc.integer({ min: 50, max: 9000 }),
    left: fc.double({ min: 0, max: 0.4, noNaN: true }),
    top: fc.double({ min: 0, max: 0.4, noNaN: true }),
    angle: fc.double({ min: -45, max: 45, noNaN: true }),
    turns: fc.nat(3),
    mirrored: fc.nat(1),
    distortion: fc.double({ min: -1, max: 1, noNaN: true }),
    reshape: anyReshape,
  })
  .map(({ width, height, distortion, reshape, ...crop }) =>
    framingOf(
      [
        {
          modules: { crop, lens: { distortion } },
          mask: { kind: "all" },
          opacity: 1,
          reshape,
        },
      ],
      builtinPlugins,
      { width, height },
    ),
  );
const fraction = fc.double({ min: 0, max: 1, noNaN: true });

describe("photoUvOf", () => {
  it("is undone by frameUvOf, whatever the crop, the lens and the bends", async () => {
    await fc.assert(
      fc.property(framed, fraction, fraction, (framing, u, v) => {
        const [backU, backV] = frameUvOf(framing, photoUvOf(framing, [u, v]));
        expect(backU).toBeCloseTo(u, 5);
        expect(backV).toBeCloseTo(v, 5);
      }),
    );
  });

  it("shows nothing from outside of the photo", async () => {
    await fc.assert(
      fc.property(framed, fraction, fraction, (framing, u, v) => {
        for (const at of photoUvOf(framing, [u, v])) {
          expect(at).toBeGreaterThan(-0.02);
          expect(at).toBeLessThan(1.02);
        }
      }),
    );
  });
});
