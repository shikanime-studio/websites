import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { headWith } from "./embedded-jpeg";
import { OrientationTagId } from "./exif/exif";
import { JpegDataView } from "./img";

describe("headWith", () => {
  it("starts a JPEG that says how to turn it, and nothing else", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 8 }), (orientation) => {
        const jpeg = new Uint8Array([...headWith(orientation), 0xff, 0xd9]);
        const exif = new JpegDataView(jpeg.buffer).getExif()!;
        expect(exif.getTagEntries()).toEqual([
          { tagId: OrientationTagId, value: orientation },
        ]);
      }),
    );
  });
});
