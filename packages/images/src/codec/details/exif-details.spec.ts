import { Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anySaid } from "../../testings/details";
import { buildTiff } from "../../testings/exif";
import { editExif, isLittleExif } from "../exif/exif-edit";
import { detailsInExif, exifOfDetails } from "./exif-details";

const tiff = fc
  .tuple(fc.boolean(), fc.string({ unit: "grapheme-ascii", maxLength: 12 }))
  .map(([littleEndian, maker]) =>
    buildTiff({ littleEndian, entries: [{ tag: 0x010f, value: maker }] }),
  );

describe("details in EXIF", () => {
  it("are read as they were written, where there is a tag for them", async () => {
    await fc.assert(
      fc.property(tiff, anySaid, (before, said) => {
        const changes = exifOfDetails(said, isLittleExif(before));
        const after = Result.getOrThrow(editExif(before, changes));
        const { description, author, copyright, takenAt, place } = said;
        expect(detailsInExif(after)).toEqual({
          ...(description && { description }),
          ...(author && { author }),
          ...(copyright && { copyright }),
          ...(takenAt && { takenAt }),
          ...(place && { place }),
        });
      }),
    );
  });

  it("say less when they are damaged, and never fail", async () => {
    await fc.assert(
      fc.property(
        tiff,
        anySaid,
        fc.nat(),
        fc.nat(255),
        (before, said, at, byte) => {
          const changes = exifOfDetails(said, isLittleExif(before));
          const after = Result.getOrThrow(editExif(before, changes));
          after[at % after.length] = byte;
          expect(detailsInExif(after)).toBeTypeOf("object");
          expect(
            detailsInExif(after.subarray(0, at % after.length)),
          ).toBeTypeOf("object");
        },
      ),
    );
  });
});
