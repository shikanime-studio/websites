import type { CropParams } from "@shikanime-studio/images";
import { frameCrop, photoUvOf } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { placeIn, spareFor } from "./cropped-picture";

const side = fc.double({ min: 0, max: 0.45, noNaN: true });
const crops: fc.Arbitrary<CropParams> = fc.record({
  ...{ left: side, top: side, right: side, bottom: side },
  angle: fc.double({ min: -45, max: 45, noNaN: true }),
  turns: fc.integer({ min: 0, max: 3 }),
  mirrored: fc.constantFrom(0, 1),
});
const sizes = fc.record({
  width: fc.integer({ min: 50, max: 4000 }),
  height: fc.integer({ min: 50, max: 4000 }),
});
const share = fc.double({ min: 0, max: 1, noNaN: true });

describe("a small picture that is cropped", () => {
  it("has each place of the photo where the engine draws it", async () => {
    await fc.assert(
      fc.property(sizes, crops, share, share, (photo, crop, across, down) => {
        const framing = frameCrop(photo, crop);
        const [a, b, c, d, e, f] = placeIn(framing);
        const [x, y] = photoUvOf(framing, [across, down]);
        const { width, height } = framing.size;
        expect((a * x + c * y + e) / width).toBeCloseTo(across, 4);
        expect((b * x + d * y + f) / height).toBeCloseTo(down, 4);
      }),
    );
  });

  it("is as large as asked, whichever side is cut off", async () => {
    const edge = 240;
    await fc.assert(
      fc.property(sizes, crops, (photo, crop) => {
        const upright = { ...crop, angle: 0 };
        const scale =
          (edge * spareFor(upright)) / Math.max(photo.width, photo.height);
        const size = {
          width: photo.width * scale,
          height: photo.height * scale,
        };
        const cropped = frameCrop(size, upright).size;
        expect(Math.max(cropped.width, cropped.height)).toBeGreaterThanOrEqual(
          edge - 1,
        );
      }),
    );
  });

  it("is made of a larger one the more is cut off, and never a smaller", async () => {
    await fc.assert(
      fc.property(crops, side, (crop, more) => {
        expect(spareFor(crop)).toBeGreaterThanOrEqual(1);
        const closer = { ...crop, right: crop.right + more };
        expect(spareFor(closer)).toBeGreaterThanOrEqual(spareFor(crop));
      }),
    );
  });
});
